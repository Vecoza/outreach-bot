using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OutreachBot.Data;
using OutreachBot.DTOs;
using OutreachBot.Models;
using System.Text.Json;

namespace OutreachBot.Controllers;

[ApiController]
[Route("api/companies")]
public class CompaniesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var companies = await db.Companies
            .Include(c => c.Analysis)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();
        return Ok(companies.Select(MapCompany));
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateCompanyDto dto)
    {
        var company = new Company { Name = dto.Name, Website = dto.Website, ContactEmail = dto.ContactEmail };
        db.Companies.Add(company);
        await db.SaveChangesAsync();
        return Ok(MapCompany(company));
    }

    [HttpPost("bulk")]
    public async Task<IActionResult> CreateBulk(List<CreateCompanyDto> dtos)
    {
        var companies = dtos.Select(dto => new Company
        {
            Name = dto.Name,
            Website = dto.Website,
            ContactEmail = dto.ContactEmail
        }).ToList();
        db.Companies.AddRange(companies);
        await db.SaveChangesAsync();
        return Ok(companies.Select(MapCompany));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var company = await db.Companies.FindAsync(id);
        if (company == null) return NotFound();
        db.Companies.Remove(company);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("{id}/status")]
    public async Task<IActionResult> UpdateStatus(int id, UpdateStatusDto dto)
    {
        var company = await db.Companies.FindAsync(id);
        if (company == null) return NotFound();

        if (Enum.TryParse<CompanyStatus>(dto.Status, out var status))
        {
            company.Status = status;
            await db.SaveChangesAsync();
            return Ok();
        }
        return BadRequest("Invalid status");
    }

    private static CompanyDto MapCompany(Company c)
    {
        CompanyAnalysisDto? analysisDto = null;
        if (c.Analysis != null)
        {
            List<OpenPositionDto>? positions = null;
            if (c.Analysis.OpenPositionsJson != null)
            {
                try
                {
                    positions = JsonSerializer.Deserialize<List<OpenPositionDto>>(
                        c.Analysis.OpenPositionsJson,
                        new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                }
                catch { }
            }
            analysisDto = new CompanyAnalysisDto(
                c.Analysis.Description, c.Analysis.Industry, c.Analysis.TechStack,
                c.Analysis.Culture, c.Analysis.HasOpenPositions, positions,
                c.Analysis.SelectedCvId, c.Analysis.GeneratedSubject, c.Analysis.GeneratedBody
            );
        }
        return new CompanyDto(c.Id, c.Name, c.Website, c.ContactEmail, c.Status.ToString(), c.CreatedAt, analysisDto);
    }

    public record UpdateStatusDto(string Status);
}
