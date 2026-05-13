using System.Text.Json;
using OutreachBot.Data;
using OutreachBot.DTOs;
using OutreachBot.Models;
using Microsoft.EntityFrameworkCore;

namespace OutreachBot.Services;

public interface ICompanyAnalysisService
{
    Task<CompanyAnalysis> AnalyzeAsync(Company company, UserProfile profile);
}

public class CompanyAnalysisService(IAnthropicService ai, AppDbContext db) : ICompanyAnalysisService
{
    public async Task<CompanyAnalysis> AnalyzeAsync(Company company, UserProfile profile)
    {
        var companyInfo = await ScrapeCompanyInfoAsync(company);
        var positions = await FindOpenPositionsAsync(company, companyInfo);
        var bestCv = await SelectBestCvAsync(profile, companyInfo, positions);
        var mail = await GenerateMailAsync(company, companyInfo, positions, profile, bestCv);

        return new CompanyAnalysis
        {
            CompanyId = company.Id,
            Description = companyInfo.Description,
            Industry = companyInfo.Industry,
            TechStack = companyInfo.TechStack,
            Culture = companyInfo.Culture,
            HasOpenPositions = positions.Count > 0,
            OpenPositionsJson = JsonSerializer.Serialize(positions),
            SelectedCvId = bestCv?.Id.ToString(),
            GeneratedSubject = mail.Subject,
            GeneratedBody = mail.Body
        };
    }

    private async Task<CompanyInfoResult> ScrapeCompanyInfoAsync(Company company)
    {
        var query = company.Website != null
            ? $"Analiziraj firmu na stranici {company.Website}. Čime se bave, koje usluge nude, tech stack, kultura."
            : $"Pretraži firmu '{company.Name}'. Čime se bave, usluge, tech stack, kultura.";

        var response = await ai.CompleteAsync(
            @"Ti si business analyst. Analiziraj firmu.
            VAŽNO: Vrati SAMO ovaj JSON, bez ikakvog teksta prije ili poslije, bez markdowna: {""description"":""opis firme u jednoj rečenici"",""industry"":""naziv industrije"",""techStack"":""tech1, tech2, tech3"",""culture"":""opis kulture""}",
            query,
            useWebSearch: true
        );

        return ParseCompanyInfo(response);
    }

    private static CompanyInfoResult ParseCompanyInfo(string response)
    {
        try
        {
            var start = response.IndexOf('{');
            var end = response.LastIndexOf('}');
            if (start < 0 || end <= start)
                return new CompanyInfoResult { Description = response.Replace("```", "").Trim(), Industry = "IT" };

            using var doc = JsonDocument.Parse(response[start..(end + 1)]);
            var root = doc.RootElement;

            static string? Str(JsonElement r, string key) =>
                r.TryGetProperty(key, out var el) && el.ValueKind == JsonValueKind.String ? el.GetString() : null;

            string? techStack = null;
            if (root.TryGetProperty("techStack", out var ts))
                techStack = ts.ValueKind == JsonValueKind.Array
                    ? string.Join(", ", ts.EnumerateArray()
                        .Where(e => e.ValueKind == JsonValueKind.String)
                        .Select(e => e.GetString()))
                    : ts.ValueKind == JsonValueKind.String ? ts.GetString() : null;

            return new CompanyInfoResult
            {
                Description = Str(root, "description"),
                Industry = Str(root, "industry"),
                TechStack = techStack,
                Culture = Str(root, "culture"),
                ContactEmail = Str(root, "contactEmail")
            };
        }
        catch
        {
            return new CompanyInfoResult { Description = response.Replace("```", "").Trim(), Industry = "IT" };
        }
    }

    private async Task<List<OpenPositionDto>> FindOpenPositionsAsync(Company company, CompanyInfoResult info)
    {
        var searchTarget = company.Website ?? company.Name;
        var response = await ai.CompleteAsync(
            "Ti si HR recruiter assistant. Pretraži otvorene pozicije za firmu i vrati SAMO JSON array bez markdowna. Format: [{\"title\": \"...\", \"url\": \"...ili null\", \"description\": \"kratki opis\"}]. Ako nema pozicija vrati prazan array [].",
            $"Pronađi sve otvorene IT/dev pozicije na {searchTarget}. Provjeri careers stranicu, LinkedIn, jobs stranice.",
            useWebSearch: true
        );

        try
        {
            var clean = CleanJson(response);
            return JsonSerializer.Deserialize<List<OpenPositionDto>>(clean, JsonOpts) ?? [];
        }
        catch
        {
            return [];
        }
    }

    private async Task<CvFile?> SelectBestCvAsync(UserProfile profile, CompanyInfoResult companyInfo, List<OpenPositionDto> positions)
    {
        if (profile.CvFiles.Count == 0) return null;
        if (profile.CvFiles.Count == 1) return profile.CvFiles[0];

        var cvList = string.Join("\n", profile.CvFiles.Select(c =>
            $"CV #{c.Id}: {c.FileName} - {c.Description ?? "bez opisa"} | Vještine: {c.Skills ?? "nepoznato"}"));

        var positionInfo = positions.Count > 0
            ? "Otvorene pozicije: " + string.Join(", ", positions.Select(p => p.Title))
            : "Nema otvorenih pozicija";

        var response = await ai.CompleteAsync(
            "Ti si career coach. Odaberi najbolji CV za ovu firmu. Vrati SAMO broj ID-a CV-a, ništa drugo.",
            $"Firma se bavi: {companyInfo.Industry} - {companyInfo.Description}\nTech stack: {companyInfo.TechStack}\n{positionInfo}\n\nDostupni CV-i:\n{cvList}\n\nKoji CV ID je najbolji?"
        );

        var idStr = response.Trim().Split(new[] { ' ', '\n', '#' }, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
        if (int.TryParse(idStr, out var id))
            return profile.CvFiles.FirstOrDefault(c => c.Id == id) ?? profile.CvFiles[0];

        return profile.CvFiles[0];
    }

    private async Task<(string Subject, string Body)> GenerateMailAsync(
     Company company, CompanyInfoResult info,
     List<OpenPositionDto> positions, UserProfile profile, CvFile? selectedCv)
    {
        var portfolioLinks = string.Join(", ", profile.PortfolioLinks.Select(p => $"{p.Title}: {p.Url}"));
        var positionContext = positions.Count > 0
            ? $"Otvorene pozicije: {string.Join(", ", positions.Select(p => p.Title))}"
            : "Nema otvorenih pozicija — pišemo spontanu prijavu";

        var cvContext = selectedCv != null
            ? $"Odabrani CV: {selectedCv.FileName} | Vještine: {selectedCv.Skills}"
            : "Nema priloženog CV-a";

        var response = await ai.CompleteAsync(
            @"Ti si ekspert za job application mailove. Pišeš kratke, personalizirane, profesionalne mailove.
Stilski smjernice: direktan ton, bez buzzworda, pokaži konkretno istraživanje o firmi.
VAŽNO: Vrati SAMO ovaj JSON, bez ikakvog teksta prije ili poslije, bez markdowna: {""subject"":""naslov maila"",""body"":""tijelo maila""}",
            $@"Napiši job application mail na bosanskom jeziku.

Firma: {company.Name}
Web: {company.Website ?? "nepoznat"}
Industrija: {info.Industry}
Opis firme: {info.Description}
Tech stack firme: {info.TechStack}
{positionContext}

Kandidat: {profile.FirstName} {profile.LastName}
Email: {profile.Email}
GitHub: {profile.GitHub ?? "nije dostupan"}
LinkedIn: {profile.LinkedIn ?? "nije dostupan"}
Portfolio: {(string.IsNullOrEmpty(portfolioLinks) ? "nije dostupan" : portfolioLinks)}
O kandidatu: {profile.AboutMe ?? "web developer"}
{cvContext}

Vrati SAMO JSON objekat, bez objašnjenja, bez markdowna, bez teksta prije ili poslije JSON-a."
        );

        return ParseMailResponse(response, profile);
    }

    private static (string Subject, string Body) ParseMailResponse(string response, UserProfile profile)
    {
        var clean = response.Replace("```json", "").Replace("```", "").Trim();
        var start = clean.IndexOf('{');
        var end = clean.LastIndexOf('}');
        if (start < 0 || end <= start)
            return ("Aplikacija za posao", clean);

        var jsonStr = clean[start..(end + 1)];


        try
        {
            using var doc = JsonDocument.Parse(jsonStr);
            var root = doc.RootElement;
            var subject = root.TryGetProperty("subject", out var s) ? s.GetString() : null;
            var body = root.TryGetProperty("body", out var b) ? b.GetString() : null;
            if (!string.IsNullOrEmpty(subject) && !string.IsNullOrEmpty(body))
                return (subject!, body!);
        }
        catch { }


        try
        {
            var subjectKey = jsonStr.IndexOf("\"subject\"", StringComparison.Ordinal);
            var bodyKey = jsonStr.IndexOf("\"body\"", StringComparison.Ordinal);
            if (subjectKey >= 0 && bodyKey >= 0)
            {
                static string? ExtractQuotedValue(string json, int keyPos)
                {
                    var colon = json.IndexOf(':', keyPos);
                    if (colon < 0) return null;
                    var q1 = json.IndexOf('"', colon + 1);
                    if (q1 < 0) return null;
                    var q2 = json.IndexOf('"', q1 + 1);
                    while (q2 > 0 && json[q2 - 1] == '\\') q2 = json.IndexOf('"', q2 + 1);
                    return q2 > q1 ? json[(q1 + 1)..q2] : null;
                }


                var bodyColon = jsonStr.IndexOf(':', bodyKey);
                var bodyQ1 = bodyColon >= 0 ? jsonStr.IndexOf('"', bodyColon + 1) : -1;
                if (bodyQ1 >= 0)
                {
                    var bodyContent = jsonStr[(bodyQ1 + 1)..];
                    var lastQuote = bodyContent.LastIndexOf('"');
                    if (lastQuote > 0) bodyContent = bodyContent[..lastQuote];
                    var subject = ExtractQuotedValue(jsonStr, subjectKey);
                    return (subject ?? "Aplikacija za posao", bodyContent.Replace("\\n", "\n").Trim());
                }
            }
        }
        catch { }

        return ("Aplikacija za posao", clean);
    }

    private static string CleanJson(string text)
    {
        var start = text.IndexOf('{');
        if (start == -1) start = text.IndexOf('[');
        var end = text.LastIndexOf('}');
        if (end == -1) end = text.LastIndexOf(']');
        if (start >= 0 && end > start)
            return text[start..(end + 1)];
        return text.Replace("```json", "").Replace("```", "").Trim();
    }

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private record CompanyInfoResult
    {
        public string? Description { get; init; }
        public string? Industry { get; init; }
        public string? TechStack { get; init; }
        public string? Culture { get; init; }
        public string? ContactEmail { get; init; }
    }

    private record MailResult(string Subject, string Body);
}
