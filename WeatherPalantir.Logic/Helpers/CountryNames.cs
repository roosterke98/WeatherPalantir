namespace WeatherPalantir.Logic.Helpers
{
    /// <summary>Az országok megjelenített neve: a szótár (meta.CountryDictionary) neve, a két alapországé magyarul.</summary>
    public static class CountryNames
    {
        public static string? Of(string? countryCode, string? dictionaryName)
        {
            return countryCode switch
            {
                "HUN" => "Magyarország",
                "AUT" => "Ausztria",
                _ => dictionaryName ?? countryCode
            };
        }
    }
}
