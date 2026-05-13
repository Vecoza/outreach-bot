using System.ComponentModel.DataAnnotations;

namespace OutreachBot.Models;

public class Company
{
    public int Id                { get; set; }
    [Required] public string Name { get; set; } = "";
    public string? Website       { get; set; }
    public string? ContactEmail  { get; set; }
    public CompanyStatus Status  { get; set; } = CompanyStatus.Pending;
    public DateTime CreatedAt    { get; set; } = DateTime.UtcNow;
    public CompanyAnalysis? Analysis { get; set; }
    public List<OutreachResult> OutreachResults { get; set; } = [];
}

public enum CompanyStatus { Pending, Analyzing, Analyzed, Sent, Skipped, Error, Replied, Rejected }

public class CompanyAnalysis
{
    public int Id          { get; set; }
    public int CompanyId   { get; set; }
    public string? Description  { get; set; }
    public string? Industry     { get; set; }
    public string? TechStack    { get; set; }
    public string? Culture      { get; set; }
    public bool HasOpenPositions    { get; set; }
    public string? OpenPositionsJson { get; set; }
    public string? SelectedCvId     { get; set; }
    public string? GeneratedSubject { get; set; }
    public string? GeneratedBody    { get; set; }
    public DateTime AnalyzedAt { get; set; } = DateTime.UtcNow;
    public Company Company     { get; set; } = null!;
}
