namespace OutreachBot.DTOs;

public record CompanyDto(
    int Id,
    string Name,
    string? Website,
    string? ContactEmail,
    string Status,
    DateTime CreatedAt,
    CompanyAnalysisDto? Analysis
);

public record CreateCompanyDto(string Name, string? Website, string? ContactEmail);

public record CompanyAnalysisDto(
    string? Description,
    string? Industry,
    string? TechStack,
    string? Culture,
    bool HasOpenPositions,
    List<OpenPositionDto>? OpenPositions,
    string? SelectedCvId,
    string? GeneratedSubject,
    string? GeneratedBody
);

public record OpenPositionDto(string Title, string? Url, string? Description);
