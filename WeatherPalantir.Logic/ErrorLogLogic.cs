using Microsoft.EntityFrameworkCore;
using WeatherPalantir.Data;
using WeatherPalantir.Entities.Dto.ErrorLog;
using WeatherPalantir.Entities.Entity;

namespace WeatherPalantir.Logic
{
    /// <summary>Az ETL (SSIS) folyamat által a meta.ErrorLog táblába írt hibák lekérdezése.</summary>
    public class ErrorLogLogic
    {
        Repository<ErrorLog> repository;

        public ErrorLogLogic(Repository<ErrorLog> repository)
        {
            this.repository = repository;
        }

        public async Task<List<ErrorLogViewDto>> ReadAsync(DateTime? from, DateTime? to, string? package, string? search, int top, CancellationToken ct)
        {
            var query = repository.GetAll();

            if (from != null)
            {
                var fromDate = from.Value.Date;
                query = query.Where(e => e.ExecutionDate >= fromDate);
            }
            if (to != null)
            {
                var toExclusive = to.Value.Date.AddDays(1);
                query = query.Where(e => e.ExecutionDate < toExclusive);
            }
            if (!string.IsNullOrWhiteSpace(package))
            {
                query = query.Where(e => e.PackageName == package);
            }
            if (!string.IsNullOrWhiteSpace(search))
            {
                // A Contains LIKE '%...%' feltétellé fordul (a % és _ karakterek escape-elésével).
                query = query.Where(e => e.ErrorMessage!.Contains(search) || e.ComponentName!.Contains(search) || e.PackageName!.Contains(search));
            }

            return await query
                .OrderByDescending(e => e.ExecutionDate)
                .ThenByDescending(e => e.LogId)
                .Take(Math.Clamp(top, 1, 5000))
                .Select(e => new ErrorLogViewDto
                {
                    LogId = e.LogId,
                    ExecutionDate = e.ExecutionDate,
                    PackageName = e.PackageName,
                    ComponentName = e.ComponentName,
                    ErrorMessage = e.ErrorMessage
                })
                .ToListAsync(ct);
        }

        public async Task<List<string>> ReadPackagesAsync(CancellationToken ct)
        {
            return await repository.GetAll()
                .Where(e => e.PackageName != null)
                .Select(e => e.PackageName!)
                .Distinct()
                .OrderBy(p => p)
                .ToListAsync(ct);
        }
    }
}
