using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OutreachBot.Data;
using OutreachBot.DTOs;
using OutreachBot.Models;

namespace OutreachBot.Controllers;

[ApiController]
[Route("api/profile")]
public class ProfileController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var profile = await db.UserProfiles
            .Include(p => p.CvFiles)
            .Include(p => p.PortfolioLinks)
            .FirstOrDefaultAsync();

        if (profile == null) return NotFound();
        return Ok(MapProfile(profile));
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateUserProfileDto dto)
    {
        var existing = await db.UserProfiles.FirstOrDefaultAsync();
        if (existing != null)
        {
            existing.FirstName = dto.FirstName;
            existing.LastName  = dto.LastName;
            existing.Email     = dto.Email;
            existing.GitHub    = dto.GitHub;
            existing.LinkedIn  = dto.LinkedIn;
            existing.AboutMe   = dto.AboutMe;
            await db.SaveChangesAsync();
            var updated = await db.UserProfiles.Include(p => p.CvFiles).Include(p => p.PortfolioLinks).FirstAsync();
            return Ok(MapProfile(updated));
        }

        var profile = new UserProfile
        {
            FirstName = dto.FirstName,
            LastName  = dto.LastName,
            Email     = dto.Email,
            GitHub    = dto.GitHub,
            LinkedIn  = dto.LinkedIn,
            AboutMe   = dto.AboutMe
        };
        db.UserProfiles.Add(profile);
        await db.SaveChangesAsync();
        return Ok(MapProfile(profile));
    }

    [HttpPost("cv")]
    public async Task<IActionResult> UploadCv([FromForm] IFormFile file, [FromForm] string? description, [FromForm] string? skills)
    {
        var profile = await db.UserProfiles.FirstOrDefaultAsync();
        if (profile == null) return BadRequest("Kreiraj profil prije upload-a CV-a");

        var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "uploads", "cvs");
        Directory.CreateDirectory(uploadsDir);
        var filePath = Path.Combine(uploadsDir, $"{Guid.NewGuid()}_{file.FileName}");

        using (var stream = System.IO.File.Create(filePath))
            await file.CopyToAsync(stream);

        var cv = new CvFile
        {
            UserProfileId = profile.Id,
            FileName      = file.FileName,
            FilePath      = filePath,
            Description   = description,
            Skills        = skills
        };
        db.CvFiles.Add(cv);
        await db.SaveChangesAsync();

        return Ok(new CvFileDto(cv.Id, cv.FileName, cv.Description, cv.Skills, cv.UploadedAt));
    }

    [HttpDelete("cv/{id}")]
    public async Task<IActionResult> DeleteCv(int id)
    {
        var cv = await db.CvFiles.FindAsync(id);
        if (cv == null) return NotFound();
        if (System.IO.File.Exists(cv.FilePath)) System.IO.File.Delete(cv.FilePath);
        db.CvFiles.Remove(cv);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("portfolio")]
    public async Task<IActionResult> AddPortfolio(AddPortfolioLinkDto dto)
    {
        var profile = await db.UserProfiles.FirstOrDefaultAsync();
        if (profile == null) return BadRequest("Kreiraj profil prvo");

        var link = new PortfolioLink { UserProfileId = profile.Id, Title = dto.Title, Url = dto.Url };
        db.PortfolioLinks.Add(link);
        await db.SaveChangesAsync();
        return Ok(new PortfolioLinkDto(link.Id, link.Title, link.Url));
    }

    [HttpDelete("portfolio/{id}")]
    public async Task<IActionResult> DeletePortfolio(int id)
    {
        var link = await db.PortfolioLinks.FindAsync(id);
        if (link == null) return NotFound();
        db.PortfolioLinks.Remove(link);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static UserProfileDto MapProfile(UserProfile p) => new(
        p.Id, p.FirstName, p.LastName, p.Email, p.GitHub, p.LinkedIn, p.AboutMe,
        p.CvFiles.Select(c => new CvFileDto(c.Id, c.FileName, c.Description, c.Skills, c.UploadedAt)).ToList(),
        p.PortfolioLinks.Select(l => new PortfolioLinkDto(l.Id, l.Title, l.Url)).ToList()
    );
}
