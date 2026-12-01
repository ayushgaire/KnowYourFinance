package com.kyf.knowyourfinance.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import com.kyf.knowyourfinance.auth.AccountPrincipal;
import com.kyf.knowyourfinance.dto.MonthlyReportResponse;
import com.kyf.knowyourfinance.dto.MonthlySummary;
import com.kyf.knowyourfinance.service.DashboardService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

/**
 * The dashboard-facing endpoints. This controller is intentionally thin -
 * it does no math itself. Its only job is: read the HTTP request, call
 * the service that actually knows how to build a report, and hand back
 * whatever it returns as JSON. Keeping controllers this "dumb" is a
 * pattern worth noticing early: it means the report-building logic in
 * DashboardService can be tested, reused, or changed without touching
 * any HTTP-specific code.
 */
@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private static final int MIN_YEAR = 1900;
    private static final int MAX_YEAR = 2200;

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    /**
     * GET /api/dashboard/report?year=2026&month=9
     *
     * This single endpoint IS the feature we've been building the whole
     * app's data layer toward: the user picks a month and year, and gets
     * back exactly what they made, what they spent, the difference, and
     * where the spending went by category.
     */
    @GetMapping("/report")
    public MonthlyReportResponse monthlyReport(
            @AuthenticationPrincipal AccountPrincipal account,
            @RequestParam int year,
            @RequestParam int month) {
        requireMonth(year, month);
        Long userId = account.ownerId();
        return dashboardService.getMonthlyReport(userId, year, month);
    }

    /**
     * GET /api/dashboard/report-range?start=2026-09-01&end=2026-09-15
     *
     * The same report shape as /report, but for an arbitrary date range
     * instead of a whole calendar month - this is what the dashboard's
     * "Custom date range" period option calls.
     */
    @GetMapping("/report-range")
    public MonthlyReportResponse reportForRange(
            @AuthenticationPrincipal AccountPrincipal account,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        requireRange(start, end);
        Long userId = account.ownerId();
        return dashboardService.getReportForRange(userId, start, end);
    }

    /**
     * GET /api/dashboard/trends?year=2026&month=10&monthsBack=6
     *
     * Returns one summary per month for a trailing window of months
     * (defaulting to the last 6), ending at the given year/month -
     * powers the "spending trends over time" chart, which shows several
     * months side by side instead of one at a time.
     */
    @GetMapping("/trends")
    public List<MonthlySummary> trends(
            @AuthenticationPrincipal AccountPrincipal account,
            @RequestParam int year,
            @RequestParam int month,
            @RequestParam(defaultValue = "6") int monthsBack) {
        requireMonth(year, month);
        Long userId = account.ownerId();
        return dashboardService.getTrends(userId, year, month, monthsBack);
    }

    private static void requireMonth(int year, int month) {
        if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Choose a month from 1 to 12 and a year from " + MIN_YEAR + " to " + MAX_YEAR + ".");
        }
    }

    private static void requireRange(LocalDate start, LocalDate end) {
        if (start.getYear() < MIN_YEAR || end.getYear() > MAX_YEAR) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Choose dates between the years " + MIN_YEAR + " and " + MAX_YEAR + ".");
        }
        if (end.isBefore(start)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The end date comes before the start date.");
        }
    }
}
