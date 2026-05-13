namespace OutreachBot.Models;

public class OutreachResult
{
    public int Id         { get; set; }
    public int CompanyId  { get; set; }
    public bool WasSent   { get; set; }
    public DateTime ActionAt { get; set; } = DateTime.UtcNow;
    public Company Company   { get; set; } = null!;
}
