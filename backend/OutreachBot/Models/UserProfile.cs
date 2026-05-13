using System.ComponentModel.DataAnnotations;

namespace OutreachBot.Models;

public class UserProfile
{
    public int Id { get; set; }
    [Required] public string FirstName { get; set; } = "";
    [Required] public string LastName  { get; set; } = "";
    [Required] public string Email     { get; set; } = "";
    public string? GitHub    { get; set; }
    public string? LinkedIn  { get; set; }
    public string? AboutMe   { get; set; }
    public List<CvFile>      CvFiles        { get; set; } = [];
    public List<PortfolioLink> PortfolioLinks { get; set; } = [];
}

public class CvFile
{
    public int Id             { get; set; }
    public int UserProfileId  { get; set; }
    public string FileName    { get; set; } = "";
    public string FilePath    { get; set; } = "";
    public string? Description { get; set; }
    public string? Skills      { get; set; }
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
    public UserProfile UserProfile { get; set; } = null!;
}

public class PortfolioLink
{
    public int Id            { get; set; }
    public int UserProfileId { get; set; }
    public string Title      { get; set; } = "";
    public string Url        { get; set; } = "";
    public UserProfile UserProfile { get; set; } = null!;
}
