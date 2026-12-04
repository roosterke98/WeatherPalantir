using System.Data;
using System.Data.Common;
using System.Globalization;
using System.Text;
using Dapper;
using Microsoft.EntityFrameworkCore;
using WeatherPalantir.Entities.Dto.Weather;
using WeatherPalantir.Entities.Helpers;

namespace WeatherPalantir.Data
{
    /// <summary>
    /// A ténytáblán (dm.FactWeather, ~2,5 millió sor) futó aggregáló, OLAP-jellegű lekérdezések.
    /// Ezek dinamikus (a kért mérőszámoktól és szintektől függő) GROUP BY lekérdezések, ezért natív SQL-ként
    /// futnak (Dapper) a <see cref="WeatherContext"/> kapcsolatán; a dimenziók és a meta táblák a Logic rétegben LINQ-val kérdezhetők le.
    /// </summary>
    public class WeatherRepository
    {
        WeatherContext ctx;

        public WeatherRepository(WeatherContext ctx)
        {
            this.ctx = ctx;
        }

        /// <summary>
        /// Kétlépcsős aggregálás: először helyszínenként és periódusonként (időbeli roll-up),
        /// majd a választott földrajzi szintre (térbeli roll-up). Így pl. a csapadék a perióduson belül
        /// összegződik, de a régió értéke a helyszínek átlaga lesz, nem az összege.
        /// </summary>
        public async Task<CubeResultDto> QueryCubeAsync(CubeQuery query, IReadOnlyList<MeasureDefinition> measures, CancellationToken ct)
        {
            var p = new DynamicParameters();
            var period = SqlFragments.PeriodExpr(query.Grain);
            var (memberKey, memberName) = SqlFragments.MemberExpr(query.Level);

            var inner = new StringBuilder();
            var outer = new StringBuilder();
            foreach (var m in measures)
            {
                var col = $"CAST({m.Sql} AS float)";
                // A napi menetnél (a nap órái szerint) az összegezhető mennyiségek is órás átlagként értelmesek.
                var aggregation = query.Grain == TimeGrain.HourOfDay && m.Aggregation == Aggregation.Sum ? Aggregation.Avg : m.Aggregation;
                switch (aggregation)
                {
                    case Aggregation.Avg:
                        inner.Append($", AVG({col}) AS [{m.Key}]");
                        outer.Append($", AVG(b.[{m.Key}]) AS [{m.Key}]");
                        break;
                    case Aggregation.Sum:
                        // A NULL-t nem tekintjük 0-nak: ha egy periódusban nincs mérés, az összeg is NULL marad.
                        inner.Append($", SUM({col}) AS [{m.Key}]");
                        outer.Append($", AVG(b.[{m.Key}]) AS [{m.Key}]");
                        break;
                    case Aggregation.Max:
                        inner.Append($", MAX({col}) AS [{m.Key}]");
                        outer.Append($", MAX(b.[{m.Key}]) AS [{m.Key}]");
                        break;
                    case Aggregation.Vector:
                        inner.Append($", AVG(SIN(RADIANS({col}))) AS [{m.Key}__s], AVG(COS(RADIANS({col}))) AS [{m.Key}__c]");
                        outer.Append($", AVG(b.[{m.Key}__s]) AS [{m.Key}__s], AVG(b.[{m.Key}__c]) AS [{m.Key}__c]");
                        break;
                }
            }

            // A ténytábla csak helyszín és periódus szerint csoportosul; a tag kulcsa és neve a kis köztes eredményen képződik.
            // Konstans kifejezés (Grain=All, Level=All) nem szerepelhet a GROUP BY-ban.
            var innerGroup = query.Grain == TimeGrain.All ? "f.LocationKey" : $"f.LocationKey, {period}";
            var outerGroup = (query.Grain, query.Level) switch
            {
                (TimeGrain.All, GeoLevel.All) => "",
                (TimeGrain.All, _) => $"GROUP BY {memberKey}",
                (_, GeoLevel.All) => "GROUP BY b.Period",
                _ => $"GROUP BY b.Period, {memberKey}"
            };
            var outerSelect = query.Level == GeoLevel.All || query.Grain == TimeGrain.All
                ? $"MIN(b.Period) AS Period, MIN({memberKey}) AS MemberKey, MIN({memberName}) AS MemberName"
                : $"b.Period, {memberKey} AS MemberKey, MIN({memberName}) AS MemberName";

            var sql = $"""
                WITH b AS (
                    SELECT f.LocationKey,
                           {period} AS Period,
                           COUNT(*) AS N
                           {inner}
                    {SqlFragments.StarJoin}
                    {SqlFragments.Where(query, p)}
                    GROUP BY {innerGroup}
                )
                SELECT {outerSelect},
                       COUNT(DISTINCT b.LocationKey) AS LocationCount, SUM(b.N) AS HourCount
                       {outer}
                FROM b
                JOIN dm.DimLocation l ON l.LocationKey = b.LocationKey
                LEFT JOIN dm.DimRegion r ON r.RegionKey = l.RegionKey
                {outerGroup}
                HAVING COUNT(*) > 0
                ORDER BY 1, 3;
                """;

            var conn = await OpenAsync(ct);
            var raw = await conn.QueryAsync(new CommandDefinition(sql, p, commandTimeout: 120, cancellationToken: ct));

            var rows = new List<CubeRowDto>();
            foreach (IDictionary<string, object?> r in raw)
            {
                var values = new Dictionary<string, double?>(measures.Count);
                foreach (var m in measures)
                {
                    if (m.Aggregation == Aggregation.Vector)
                    {
                        var s = r[$"{m.Key}__s"] as double?;
                        var c = r[$"{m.Key}__c"] as double?;
                        values[m.Key] = s is null || c is null || (Math.Abs(s.Value) < 1e-9 && Math.Abs(c.Value) < 1e-9)
                            ? null
                            : Math.Round((Math.Atan2(s.Value, c.Value) * 180 / Math.PI + 360) % 360, 1);
                    }
                    else
                    {
                        values[m.Key] = r[m.Key] is double d ? Math.Round(d, 2) : null;
                    }
                }

                rows.Add(new CubeRowDto
                {
                    Period = r["Period"] as DateTime?,
                    MemberKey = Convert.ToString(r["MemberKey"], CultureInfo.InvariantCulture)!,
                    MemberName = (string)r["MemberName"]!,
                    LocationCount = Convert.ToInt32(r["LocationCount"]),
                    HourCount = Convert.ToInt32(r["HourCount"]),
                    Values = values
                });
            }

            return new CubeResultDto
            {
                Grain = query.Grain,
                Level = query.Level,
                Measures = measures.Select(m => m.Key).ToList(),
                Periods = rows.Where(x => x.Period.HasValue).Select(x => x.Period!.Value).Distinct().Order().ToList(),
                Rows = rows
            };
        }

        public async Task<List<ConditionCountDto>> GetConditionCountsAsync(CubeQuery query, CancellationToken ct)
        {
            var p = new DynamicParameters();
            var sql = $"""
                SELECT f.WeatherConditionKey,
                       COALESCE(wc.[Description], N'Ismeretlen') AS [Description],
                       wc.Severity,
                       COUNT(*) AS Hours
                {SqlFragments.StarJoin}
                LEFT JOIN dm.DimWeatherCondition wc ON wc.WeatherConditionKey = f.WeatherConditionKey
                {SqlFragments.Where(query, p)}
                GROUP BY f.WeatherConditionKey, wc.[Description], wc.Severity
                ORDER BY Hours DESC;
                """;
            var conn = await OpenAsync(ct);
            var result = await conn.QueryAsync<ConditionCountDto>(new CommandDefinition(sql, p, commandTimeout: 120, cancellationToken: ct));
            return result.ToList();
        }

        /// <summary>
        /// Az időjárási viszonyok óraszáma periódusonként, a választott időbeli szinten. A súlyosság (Severity)
        /// szerinti felgöngyölítést a kliens végzi, így a lefúrás (súlyosság → viszony) nem igényel új lekérdezést.
        /// </summary>
        public async Task<List<ConditionSeriesRowDto>> GetConditionSeriesAsync(CubeQuery query, CancellationToken ct)
        {
            var p = new DynamicParameters();
            var period = SqlFragments.PeriodExpr(query.Grain);
            var groupPeriod = query.Grain == TimeGrain.All ? "" : $"{period}, ";
            var sql = $"""
                SELECT {period} AS Period,
                       f.WeatherConditionKey,
                       COALESCE(wc.[Description], N'Ismeretlen') AS [Description],
                       wc.Severity,
                       COUNT(*) AS Hours
                {SqlFragments.StarJoin}
                LEFT JOIN dm.DimWeatherCondition wc ON wc.WeatherConditionKey = f.WeatherConditionKey
                {SqlFragments.Where(query, p)}
                GROUP BY {groupPeriod}f.WeatherConditionKey, wc.[Description], wc.Severity
                ORDER BY 1, 2;
                """;
            var conn = await OpenAsync(ct);
            var result = await conn.QueryAsync<ConditionSeriesRowDto>(new CommandDefinition(sql, p, commandTimeout: 120, cancellationToken: ct));
            return result.ToList();
        }

        /// <summary>Szélrózsa: 16 égtáj-szektor × szélsebesség-sáv gyakorisága (órák száma).</summary>
        public async Task<List<WindRoseCellDto>> GetWindRoseAsync(CubeQuery query, CancellationToken ct)
        {
            var p = new DynamicParameters();
            var sql = $"""
                SELECT CAST(ROUND(f.WindDirection / 22.5, 0) AS int) % 16 AS Sector,
                       CASE WHEN f.WindSpeed < 5 THEN 0
                            WHEN f.WindSpeed < 15 THEN 1
                            WHEN f.WindSpeed < 25 THEN 2
                            WHEN f.WindSpeed < 40 THEN 3
                            ELSE 4 END AS SpeedBand,
                       COUNT(*) AS Hours
                {SqlFragments.StarJoin}
                {SqlFragments.Where(query, p)} AND f.WindDirection IS NOT NULL AND f.WindSpeed IS NOT NULL
                GROUP BY CAST(ROUND(f.WindDirection / 22.5, 0) AS int) % 16,
                         CASE WHEN f.WindSpeed < 5 THEN 0
                              WHEN f.WindSpeed < 15 THEN 1
                              WHEN f.WindSpeed < 25 THEN 2
                              WHEN f.WindSpeed < 40 THEN 3
                              ELSE 4 END;
                """;
            var conn = await OpenAsync(ct);
            var result = await conn.QueryAsync<WindRoseCellDto>(new CommandDefinition(sql, p, commandTimeout: 120, cancellationToken: ct));
            return result.ToList();
        }

        /// <summary>
        /// Egy mérőszám óránkénti értékeinek gyakorisági eloszlása tagonként (helyszín / régió / ország):
        /// a <paramref name="binWidth"/> szélességű osztályokba eső órák száma.
        /// </summary>
        public async Task<List<HistogramRowDto>> GetHistogramAsync(CubeQuery query, MeasureDefinition measure, double binWidth, CancellationToken ct)
        {
            var p = new DynamicParameters();
            p.Add("BinWidth", binWidth);
            var (memberKey, memberName) = SqlFragments.MemberExpr(query.Level);
            var bin = $"CAST(FLOOR(CAST({measure.Sql} AS float) / @BinWidth) AS int)";
            // Konstans kifejezés (Level=All) nem szerepelhet a GROUP BY-ban.
            var group = query.Level == GeoLevel.All ? "h.Bin" : $"{memberKey}, h.Bin";
            var sql = $"""
                WITH h AS (
                    SELECT f.LocationKey,
                           {bin} AS Bin,
                           COUNT(*) AS Hours
                    {SqlFragments.StarJoin}
                    {SqlFragments.Where(query, p)} AND {measure.Sql} IS NOT NULL
                    GROUP BY f.LocationKey, {bin}
                )
                SELECT MIN({memberKey}) AS MemberKey,
                       MIN({memberName}) AS MemberName,
                       h.Bin,
                       SUM(h.Hours) AS Hours
                FROM h
                JOIN dm.DimLocation l ON l.LocationKey = h.LocationKey
                LEFT JOIN dm.DimRegion r ON r.RegionKey = l.RegionKey
                GROUP BY {group}
                ORDER BY 1, 3;
                """;
            var conn = await OpenAsync(ct);
            var raw = await conn.QueryAsync(new CommandDefinition(sql, p, commandTimeout: 120, cancellationToken: ct));
            return raw.Select(r => (IDictionary<string, object?>)r).Select(r => new HistogramRowDto
            {
                MemberKey = Convert.ToString(r["MemberKey"], CultureInfo.InvariantCulture)!,
                MemberName = (string)r["MemberName"]!,
                Bin = (int)r["Bin"]!,
                Hours = Convert.ToInt32(r["Hours"])
            }).ToList();
        }

        public async Task<DataRangeDto> GetDataRangeAsync(CancellationToken ct)
        {
            const string sql = """
                SELECT MIN(t.[Datetime]) AS [Min],
                       MAX(t.[Datetime]) AS [Max],
                       MAX(CASE WHEN f.IsForecast = 0 THEN t.[Datetime] END) AS HistoricalMax,
                       MIN(CASE WHEN f.IsForecast = 1 THEN t.[Datetime] END) AS ForecastMin,
                       MAX(CASE WHEN f.IsForecast = 1 THEN t.[Datetime] END) AS ForecastMax
                FROM dm.FactWeather f
                JOIN dm.DimTime t ON t.TimeKey = f.TimeKey;
                """;
            var conn = await OpenAsync(ct);
            return await conn.QuerySingleAsync<DataRangeDto>(new CommandDefinition(sql, cancellationToken: ct));
        }

        /// <summary>A context kapcsolata; a lezárásáról a context gondoskodik (a kérés végén).</summary>
        private async Task<DbConnection> OpenAsync(CancellationToken ct)
        {
            var conn = ctx.Database.GetDbConnection();
            if (conn.State != ConnectionState.Open) await conn.OpenAsync(ct);
            return conn;
        }
    }
}
