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

    private String register(String email, String company) throws Exception {
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Asha Menon\",\"email\":\"" + email + "\",\"password\":\"Secret@123\",\"companyName\":\"" + company + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.emailVerified").value(false))
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + json.readTree(body).get("token").asText();
    }

    private void verifyEmail(String token) throws Exception {
        String sent = mvc.perform(post("/api/account/email/send").header("Authorization", token))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String code = json.readTree(sent).get("devCode").asText();
        assertThat(code).matches("\\d{6}");
        mvc.perform(post("/api/account/email/verify").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"" + (code.equals("000000") ? "111111" : "000000") + "\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/account/email/verify").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"" + code + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailVerified").value(true));
    }

    @Test
    void newAccountsVerifyTheirEmailBeforeBuildingAPipeline() throws Exception {
        String token = register("asha@gmail.com", "Acme Software");
        mvc.perform(post("/api/shortlist").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"collegeId\":1,\"roleCode\":\"FRONTEND\",\"openings\":10,\"offerLpa\":6.5}"))
                .andExpect(status().isForbidden());
        verifyEmail(token);
        mvc.perform(get("/api/auth/me").header("Authorization", token))
                .andExpect(jsonPath("$.emailVerified").value(true))
                .andExpect(jsonPath("$.companyStatus").value("NONE"));
    }

    @Test
    void personalEmailsWaitForAnAdminAndWorkEmailsVerifyThemselves() throws Exception {
        String personal = register("ravi.hr@gmail.com", "Acme Software");
        verifyEmail(personal);
        mvc.perform(post("/api/account/company").header("Authorization", personal).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyWebsite\":\"acme.example\",\"jobTitle\":\"HR Manager\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyStatus").value("PENDING"));

        String admin = login(DataSeeder.DEMO_ADMIN_EMAIL, DataSeeder.DEMO_ADMIN_PASSWORD);
        String queue = mvc.perform(get("/api/admin/verifications").header("Authorization", admin))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long id = 0;
        for (JsonNode r : json.readTree(queue).get("pending")) if (r.get("email").asText().equals("ravi.hr@gmail.com")) id = r.get("userId").asLong();
        assertThat(id).isPositive();
        mvc.perform(post("/api/admin/verifications/" + id).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"approve\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"));
        mvc.perform(get("/api/admin/verifications").header("Authorization", personal)).andExpect(status().isForbidden());

        String work = register("neha@talent.acme.example", "Acme Software");
        verifyEmail(work);
        mvc.perform(post("/api/account/company").header("Authorization", work).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyWebsite\":\"https://www.acme.example/careers\",\"jobTitle\":\"Talent Partner\"}"))
                .andExpect(jsonPath("$.companyStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.companyMethod").value("DOMAIN"));
    }
}
