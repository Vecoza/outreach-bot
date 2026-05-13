using Microsoft.EntityFrameworkCore;
using OutreachBot.Data;
using OutreachBot.Models;

namespace OutreachBot.Services;

public interface IOutreachService
{
    Task<CompanyAnalysis> RunAnalysisAsync(int companyId, int profileId);
    Task RecordActionAsync(int companyId, bool sent);
}

public class OutreachService(AppDbContext db, ICompanyAnalysisService analysisService) : IOutreachService
{
    public async Task<CompanyAnalysis> RunAnalysisAsync(int companyId, int profileId)
    {
        var company = await db.Companies
            .Include(c => c.Analysis)
            .FirstOrDefaultAsync(c => c.Id == companyId)
            ?? throw new KeyNotFoundException($"Company {companyId} not found");

        var profile = await db.UserProfiles
            .Include(p => p.CvFiles)
            .Include(p => p.PortfolioLinks)
            .FirstOrDefaultAsync(p => p.Id == profileId)
            ?? throw new KeyNotFoundException($"Profile {profileId} not found");

        company.Status = CompanyStatus.Analyzing;
        await db.SaveChangesAsync();

        try
        {
            if (company.Analysis != null)
                db.CompanyAnalyses.Remove(company.Analysis);

            var analysis = await analysisService.AnalyzeAsync(company, profile);
            db.CompanyAnalyses.Add(analysis);

            company.Status = CompanyStatus.Analyzed;


            if (company.ContactEmail == null)
            {

            }

            await db.SaveChangesAsync();
            return analysis;
        }
        catch (Exception)
        {
            company.Status = CompanyStatus.Error;
            await db.SaveChangesAsync();
            throw;
        }
    }

    public async Task RecordActionAsync(int companyId, bool sent)
    {
        var company = await db.Companies.FindAsync(companyId)
            ?? throw new KeyNotFoundException($"Company {companyId} not found");

        company.Status = sent ? CompanyStatus.Sent : CompanyStatus.Skipped;

        db.OutreachResults.Add(new OutreachResult
        {
            CompanyId = companyId,
            WasSent = sent
        });

        await db.SaveChangesAsync();
    }
}
