package com.campusmatch.scoring;

/** Engineering branches the platform understands. */
public enum Branch {
    CSE("CSE", "Computer Science and Engineering"),
    IT("IT", "Information Technology"),
    AIDS("AI&DS", "Artificial Intelligence and Data Science"),
    AIML("AI&ML", "Artificial Intelligence and Machine Learning"),
    CSBS("CSBS", "Computer Science and Business Systems"),
    ECE("ECE", "Electronics and Communication Engineering"),
    EEE("EEE", "Electrical and Electronics Engineering"),
    MECH("MECH", "Mechanical Engineering"),
    CIVIL("CIVIL", "Civil Engineering"),
    CHEM("CHEM", "Chemical Engineering"),
    BIOTECH("BIOTECH", "Biotechnology"),
    AERO("AERO", "Aeronautical and Aerospace Engineering"),
    /** College-wide figures for all B.E./B.Tech branches, used when branch-wise data is not published. */
    ALL_UG("All UG", "All B.E./B.Tech branches");

    private final String shortName;
    private final String fullName;

    Branch(String shortName, String fullName) {
        this.shortName = shortName;
        this.fullName = fullName;
    }

    public String shortName() { return shortName; }
    public String fullName() { return fullName; }

    /** Accepts the enum name ("AIDS") or the short name ("AI&DS"), any case. */
    public static Branch parse(String value) {
        String v = value.trim();
        for (Branch b : values()) {
            if (b.name().equalsIgnoreCase(v) || b.shortName.equalsIgnoreCase(v)) return b;
        }
        throw new IllegalArgumentException("Unknown branch: " + value);
    }
}
