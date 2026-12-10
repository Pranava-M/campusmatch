package com.campusmatch.data;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.campusmatch.scoring.Branch;
import java.io.StringReader;
import java.util.List;
import org.junit.jupiter.api.Test;

class CsvTest {

    @Test
    void readsQuotedFieldsWithCommas() throws Exception {
        List<Csv.Row> rows = Csv.read(new StringReader("name,city\n\"Banyan, Institute\",Coimbatore\n"));
        assertThat(rows.get(0).get("name")).isEqualTo("Banyan, Institute");
    }

    @Test
    void branchStatRowAcceptsShortBranchNames() throws Exception {
        Csv.Row row = Csv.read(new StringReader(
                "collegeCode,branch,year,graduating,placed,medianLpa\nC1,AI&DS,2026,60,50,5.2\n")).get(0);
        DemoDataset.StatRow s = DemoDataset.stat(row);
        assertThat(s.branch()).isEqualTo(Branch.AIDS);
        assertThat(s.averageLpa()).isEqualTo(5.2); // defaults to the median when missing
    }

    @Test
    void placedCannotExceedGraduating() throws Exception {
        Csv.Row row = Csv.read(new StringReader(
                "collegeCode,branch,year,graduating,placed,medianLpa\nC1,CSE,2026,60,70,5.2\n")).get(0);
        assertThatThrownBy(() -> DemoDataset.stat(row)).hasMessageContaining("line 2");
    }

    @Test
    void demoDatasetLoads() {
        assertThat(DemoDataset.colleges(DemoDataset.REAL)).isNotEmpty();
        assertThat(DemoDataset.colleges(DemoDataset.DEMO)).isNotEmpty();
        assertThat(DemoDataset.branchStats(DemoDataset.REAL)).allSatisfy(s -> assertThat(s.source()).startsWith("https://"));
        assertThat(DemoDataset.roles()).extracting(DemoDataset.RoleRow::code).contains("FRONTEND");
    }
}
