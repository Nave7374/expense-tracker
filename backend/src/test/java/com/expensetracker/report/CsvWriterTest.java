package com.expensetracker.report;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

class CsvWriterTest {

    @Test
    void neutralisesFormulaInjectionAndEscapesSpecialCharacters() {
        assertThat(CsvWriter.escape("=HYPERLINK(\"http://x\")")).isEqualTo("\"'=HYPERLINK(\"\"http://x\"\")\"");
        assertThat(CsvWriter.escape("+1")).isEqualTo("'+1");
        assertThat(CsvWriter.escape("-cmd")).isEqualTo("'-cmd");
        assertThat(CsvWriter.escape("@SUM(A1)")).isEqualTo("'@SUM(A1)");
        assertThat(CsvWriter.escape("lunch, with team")).isEqualTo("\"lunch, with team\"");
        assertThat(CsvWriter.escape(null)).isEmpty();
    }

    @Test
    void doesNotTouchNumbers() {
        assertThat(CsvWriter.escape(new BigDecimal("-12.50"))).isEqualTo("-12.50");
    }

    @Test
    void writesBomAndCrlfRows() {
        byte[] out = new CsvWriter().row(Arrays.asList("a", "b")).toBytes();
        String s = new String(out, StandardCharsets.UTF_8);
        assertThat(s).startsWith("\uFEFF").endsWith("a,b\r\n");
    }
}
