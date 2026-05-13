using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OutreachBot.Data;
using OutreachBot.DTOs;
using OutreachBot.Services;

namespace OutreachBot.Controllers;

[ApiController]
[Route("api/outreach")]
public class OutreachController(IOutreachService outreachService, IAnthropicService ai, AppDbContext db) : ControllerBase
{
    [HttpPost("analyze")]
    public async Task<IActionResult> Analyze(AnalyzeCompanyRequest req)
    {
        try
        {
            var result = await outreachService.RunAnalysisAsync(req.CompanyId, req.UserProfileId);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"Greška pri analizi: {ex.Message}");
        }
    }

    [HttpPost("action")]
    public async Task<IActionResult> RecordAction(OutreachActionDto dto)
    {
        await outreachService.RecordActionAsync(dto.CompanyId, dto.Send);
        return Ok();
    }

    [HttpPost("regenerate-mail")]
    public async Task<IActionResult> RegenerateMail(RegenerateMailDto req)
    {
        var company = await db.Companies.FindAsync(req.CompanyId);
        var profile = await db.UserProfiles
            .Include(p => p.CvFiles)
            .Include(p => p.PortfolioLinks)
            .FirstOrDefaultAsync(p => p.Id == req.UserProfileId);

        if (company == null || profile == null)
            return NotFound();

        var portfolioLinks = string.Join(", ", profile.PortfolioLinks.Select(p => $"{p.Title}: {p.Url}"));

        var response = await ai.CompleteAsync(
            @"Ti si ekspert za job application mailove. Uredi postojeći mail prema uputama korisnika.
VAŽNO: Odgovori ISKLJUČIVO u JSON formatu bez teksta prije ili poslije:
{""subject"": ""..."", ""body"": ""...""}",
            $@"Firma: {company.Name}
Kandidat: {profile.FirstName} {profile.LastName}
GitHub: {profile.GitHub ?? ""}
Portfolio: {portfolioLinks}

Trenutni subject: {req.CurrentSubject}
Trenutni body:
{req.CurrentBody}

Uputa za izmjenu: {req.Prompt}

Vrati SAMO JSON sa izmijenjenim mailom."
        );

        try
        {
            var start = response.IndexOf('{');
            var end = response.LastIndexOf('}');
            if (start >= 0 && end > start)
            {
                var json = response[start..(end + 1)];
                var parsed = System.Text.Json.JsonSerializer.Deserialize<MailDto>(json,
                    new System.Text.Json.JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                if (parsed != null)
                    return Ok(new { subject = parsed.Subject, body = parsed.Body });
            }
        }
        catch { }

        return Ok(new { subject = req.CurrentSubject, body = response });
    }

    private record MailDto(string Subject, string Body);
}

public record RegenerateMailDto(
    int CompanyId, int UserProfileId,
    string CurrentSubject, string CurrentBody, string Prompt);
