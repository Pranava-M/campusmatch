package com.campusmatch.web;

import com.campusmatch.scoring.HiringPlanner;
import com.campusmatch.scoring.ScoringEngine;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AppConfig {

    /** The scoring classes are plain Java; registering them here makes them injectable. */
    @Bean
    ScoringEngine scoringEngine() {
        return new ScoringEngine();
    }

    @Bean
    HiringPlanner hiringPlanner() {
        return new HiringPlanner();
    }

    /** Adds an "Authorize" button to Swagger UI that takes the JWT from /api/auth/login. */
    @Bean
    OpenAPI openApi() {
        return new OpenAPI()
                .info(new Info().title("CampusMatch API").version("1.0")
                        .description("Rank campuses for a role, offer and location."))
                .components(new Components().addSecuritySchemes("bearer",
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList("bearer"));
    }
}
