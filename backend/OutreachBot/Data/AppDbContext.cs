using Microsoft.EntityFrameworkCore;
using OutreachBot.Models;

namespace OutreachBot.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
    public DbSet<CvFile> CvFiles => Set<CvFile>();
    public DbSet<PortfolioLink> PortfolioLinks => Set<PortfolioLink>();
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<CompanyAnalysis> CompanyAnalyses => Set<CompanyAnalysis>();
    public DbSet<OutreachResult> OutreachResults => Set<OutreachResult>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<UserProfile>()
            .HasMany(u => u.CvFiles)
            .WithOne(c => c.UserProfile)
            .HasForeignKey(c => c.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<UserProfile>()
            .HasMany(u => u.PortfolioLinks)
            .WithOne(p => p.UserProfile)
            .HasForeignKey(p => p.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Company>()
            .HasOne(c => c.Analysis)
            .WithOne(a => a.Company)
            .HasForeignKey<CompanyAnalysis>(a => a.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
