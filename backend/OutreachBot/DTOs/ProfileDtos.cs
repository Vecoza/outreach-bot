namespace OutreachBot.DTOs;

public record UserProfileDto(
    int Id,
    string FirstName,
    string LastName,
    string Email,
    string? GitHub,
    string? LinkedIn,
    string? AboutMe,
    List<CvFileDto> CvFiles,
    List<PortfolioLinkDto> PortfolioLinks
);

public record CreateUserProfileDto(
    string FirstName,
    string LastName,
    string Email,
    string? GitHub,
    string? LinkedIn,
    string? AboutMe
);

public record CvFileDto(int Id, string FileName, string? Description, string? Skills, DateTime UploadedAt);
public record PortfolioLinkDto(int Id, string Title, string Url);
public record AddPortfolioLinkDto(string Title, string Url);
