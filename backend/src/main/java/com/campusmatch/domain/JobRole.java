package com.campusmatch.domain;

import com.campusmatch.scoring.Branch;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.MapKeyEnumerated;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * A job role and the branches it hires from. The weight says how well each
 * branch fits: 1.0 is a perfect fit, 0.5 means "can do it with some training".
 */
@Entity
public class JobRole {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false)
    private String name;

    private String category;

    /** Pipe-separated, e.g. "React|TypeScript". */
    private String skills;

    /** Estimated share of all B.E./B.Tech graduates who fit this role (used with college-wide data). */
    private double allUgShare = 0.5;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "job_role_branch_weight", joinColumns = @JoinColumn(name = "job_role_id"))
    @MapKeyEnumerated(EnumType.STRING)
    @MapKeyColumn(name = "branch", length = 10)
    @Column(name = "weight")
    private Map<Branch, Double> branchWeights = new HashMap<>();

    protected JobRole() { }

    public JobRole(String code, String name, String category, List<String> skills, Map<Branch, Double> weights,
                   double allUgShare) {
        this.allUgShare = allUgShare;
        this.code = code;
        this.name = name;
        this.category = category;
        this.skills = String.join("|", skills);
        this.branchWeights = new HashMap<>(weights);
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public String getCategory() { return category; }
    public double getAllUgShare() { return allUgShare; }

    public List<String> getSkills() {
        return skills == null || skills.isBlank() ? List.of() : Arrays.asList(skills.split("\\|"));
    }

    public Map<Branch, Double> getBranchWeights() {
        return branchWeights.isEmpty() ? Map.of() : new EnumMap<>(branchWeights);
    }
}
