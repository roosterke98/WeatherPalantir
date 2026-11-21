namespace WeatherPalantir.Entities.Dto.ErrorLog
{
    public class ErrorLogViewDto
    {
        public int LogId { get; set; }
        public DateTime? ExecutionDate { get; set; }
        public string? PackageName { get; set; }
        public string? ComponentName { get; set; }
        public string? ErrorMessage { get; set; }
    }
}
