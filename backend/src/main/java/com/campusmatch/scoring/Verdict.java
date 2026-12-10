package com.campusmatch.scoring;

public enum Verdict {
    STRONG("Strong match"),
    GOOD("Good match"),
    FAIR("Fair match"),
    WEAK("Weak match"),
    OFFER_BELOW_MARKET("Offer below this campus's market"),
    NO_PIPELINE("No graduates in relevant branches");

    private final String label;

    Verdict(String label) { this.label = label; }

    public String label() { return label; }
}
