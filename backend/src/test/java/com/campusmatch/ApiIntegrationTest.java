package com.campusmatch;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.campusmatch.data.DataSeeder;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** Starts the whole app on an in-memory database seeded with the demo data. */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:campusmatch-test;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class ApiIntegrationTest {
    private static final String FRONTEND_SEARCH =
            "{\"city\":\"Coimbatore\",\"roleCode\":\"FRONTEND\",\"openings\":10,\"offerLpa\":6.5}";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private String login(String email, String password) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + json.readTree(body).get("token").asText();
    }

    private String hr() throws Exception {
        return login(DataSeeder.DEMO_HR_EMAIL, DataSeeder.DEMO_HR_PASSWORD);
    }

    @Test
    void searchNeedsALogin() throws Exception {
        mvc.perform(post("/api/search").contentType(MediaType.APPLICATION_JSON).content(FRONTEND_SEARCH))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void wrongPasswordIsRejected() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + DataSeeder.DEMO_HR_EMAIL + "\",\"password\":\"nope\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void searchRanksCampusesByScore() throws Exception {
        String body = mvc.perform(post("/api/search").header("Authorization", hr())
                        .contentType(MediaType.APPLICATION_JSON).content(FRONTEND_SEARCH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role.name").value("Frontend Developer"))
                .andReturn().getResponse().getContentAsString();

        JsonNode results = json.readTree(body).get("results");
        assertThat(results.size()).isGreaterThan(3);
        for (int i = 1; i < results.size(); i++) {
            if (results.get(i).get("verdict").asText().equals("NO_PIPELINE")) continue;
            assertThat(results.get(i - 1).get("score").asInt()).isGreaterThanOrEqualTo(results.get(i).get("score").asInt());
        }
        assertThat(results.get(0).get("components").size()).isEqualTo(5);
    }

    @Test
    void unknownCityIsA404WithAClearMessage() throws Exception {
        mvc.perform(post("/api/search").header("Authorization", hr()).contentType(MediaType.APPLICATION_JSON)
                        .content(FRONTEND_SEARCH.replace("Coimbatore", "Atlantis")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("We don't have campus data for Atlantis yet"));
    }

    @Test
    void invalidOfferIsRejected() throws Exception {
        mvc.perform(post("/api/search").header("Authorization", hr()).contentType(MediaType.APPLICATION_JSON)
                        .content(FRONTEND_SEARCH.replace("6.5", "0")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void hrUsersCannotUseAdminEndpoints() throws Exception {
        mvc.perform(get("/api/admin/colleges").header("Authorization", hr())).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/colleges")
                        .header("Authorization", login(DataSeeder.DEMO_ADMIN_EMAIL, DataSeeder.DEMO_ADMIN_PASSWORD)))
                .andExpect(status().isOk());
    }

    @Test
    void explorerListsEveryCollegeWithYearlyFigures() throws Exception {
        mvc.perform(get("/api/explore/colleges")).andExpect(status().isUnauthorized());
        String body = mvc.perform(get("/api/explore/colleges").header("Authorization", hr()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode list = json.readTree(body);
        assertThat(list.size()).isGreaterThan(10);
        JsonNode first = list.get(0);
        assertThat(first.get("years").size()).isGreaterThan(0);
        JsonNode year = first.get("years").get(0);
        assertThat(year.get("placementPercent").asDouble()).isBetween(0.0, 100.0);
        assertThat(year.get("medianLpa").asDouble()).isPositive();
    }

    @Test
    void shortlistRoundTrip() throws Exception {
        String token = hr();
        String created = mvc.perform(post("/api/shortlist").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":1,\"roleCode\":\"FRONTEND\",\"openings\":10,\"offerLpa\":6.5}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long id = json.readTree(created).get("id").asLong();

        mvc.perform(patch("/api/shortlist/" + id).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONTACTED\",\"notes\":\"Spoke to the placement officer\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONTACTED"));

        String csv = mvc.perform(get("/api/shortlist/export").header("Authorization", token))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(csv).contains("Spoke to the placement officer");
    }
}
