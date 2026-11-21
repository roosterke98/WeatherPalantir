namespace WeatherPalantir.Entities.Helpers
{
    /// <summary>Az időbeli részletesség. A <c>HourOfDay</c> a nap órái szerinti (0–23) átlagos napi menetet adja.</summary>
    public enum TimeGrain { Hour, Day, Month, Year, All, HourOfDay }

    /// <summary>
    /// A földrajzi hierarchia szintjei a legrészletesebbtől: helyszín → település (locality) → város / járás (city)
    /// → régió (megye) → ország → összesen.
    /// </summary>
    public enum GeoLevel { Location, Locality, City, Region, Country, All }

    /// <summary>Mért (historical), előrejelzett (forecast) vagy mindkét fajta adat.</summary>
    public enum DataKind { All, Historical, Forecast }
}
