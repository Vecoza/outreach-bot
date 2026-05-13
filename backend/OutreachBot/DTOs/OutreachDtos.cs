namespace OutreachBot.DTOs;

public record OutreachActionDto(int CompanyId, bool Send);
public record AnalyzeCompanyRequest(int CompanyId, int UserProfileId);
