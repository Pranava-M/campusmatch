package com.campusmatch.search;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

/** "We need {openings} {role} near {city} at {offerLpa} LPA." */
public record SearchRequest(
        @NotBlank String city,
        @Min(5) @Max(300) Integer radiusKm,
        @NotBlank String roleCode,
        @Min(1) @Max(1000) int openings,
        @DecimalMin("1.0") @DecimalMax("100.0") double offerLpa) { }
