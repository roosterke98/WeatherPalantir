using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace WeatherPalantir.Entities.Entity
{
    /// <summary>Az ETL (SSIS) futása közben keletkezett hibák naplója (meta.ErrorLog).</summary>
    [Table("ErrorLog", Schema = "meta")]
    public class ErrorLog
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int LogId { get; set; }

        [Column(TypeName = "datetime")]
        public DateTime? ExecutionDate { get; set; }

        [StringLength(100)]
        public string? PackageName { get; set; }

        [StringLength(100)]
        public string? ComponentName { get; set; }

        public string? ErrorMessage { get; set; }
    }
}
