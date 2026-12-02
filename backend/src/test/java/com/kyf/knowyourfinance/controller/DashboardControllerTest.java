package com.kyf.knowyourfinance.controller;

import com.kyf.knowyourfinance.service.DashboardService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** A bad month or date range is the caller's mistake: it must be a 400 that says so, never a 500. */
@org.springframework.context.annotation.Import(com.kyf.knowyourfinance.auth.SecurityConfiguration.class)
@WebMvcTest(DashboardController.class)
@AuthenticatedTestAccount
class DashboardControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private DashboardService dashboardService;

    @Test
    void aMonthOutsideOneToTwelveIsRefused() throws Exception {
        for (String month : new String[] {"0", "13", "-1"}) {
            mockMvc.perform(get("/api/dashboard/report?year=2026&month=" + month))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").exists());
            mockMvc.perform(get("/api/dashboard/trends?year=2026&month=" + month))
                    .andExpect(status().isBadRequest());
        }
        verify(dashboardService, never()).getMonthlyReport(anyLong(), anyInt(), anyInt());
    }

    @Test
    void anAbsurdYearIsRefused() throws Exception {
        mockMvc.perform(get("/api/dashboard/report?year=0&month=1")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/dashboard/report?year=2147483647&month=1")).andExpect(status().isBadRequest());
    }

    @Test
    void aRangeThatEndsBeforeItStartsIsRefused() throws Exception {
        mockMvc.perform(get("/api/dashboard/report-range?start=2026-09-30&end=2026-09-01"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The end date comes before the start date."));
    }

    @Test
    void aRangeWithAnImpossibleYearIsRefused() throws Exception {
        mockMvc.perform(get("/api/dashboard/report-range?start=-999999999-01-01&end=2026-09-01"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aValidMonthAndASingleDayRangeAreAccepted() throws Exception {
        mockMvc.perform(get("/api/dashboard/report?year=2026&month=9")).andExpect(status().isOk());
        mockMvc.perform(get("/api/dashboard/report-range?start=2026-09-01&end=2026-09-01")).andExpect(status().isOk());
    }
}
