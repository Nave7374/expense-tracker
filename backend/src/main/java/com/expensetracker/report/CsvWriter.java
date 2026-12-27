package com.expensetracker.report;

import java.nio.charset.StandardCharsets;
import java.util.List;

/** Minimal RFC 4180 writer with spreadsheet formula-injection protection. */
public final class CsvWriter {

    private final StringBuilder sb = new StringBuilder("\uFEFF");   // BOM so Excel detects UTF-8 (e.g. the rupee sign)

    public CsvWriter row(List<?> cells) {
        for (int i = 0; i < cells.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(escape(cells.get(i)));
        }
        sb.append("\r\n");
        return this;
    }

    public byte[] toBytes() {
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    static String escape(Object value) {
        if (value == null) return "";
        String s = value.toString();
        // Only text can be weaponised; numbers produced by BigDecimal.toString() are written as-is.
        if (!(value instanceof Number) && !s.isEmpty() && "=+-@\t\r".indexOf(s.charAt(0)) >= 0) {
            s = "'" + s;
        }
        if (s.contains(",") || s.contains("\"") || s.contains("\n") || s.contains("\r")) {
            s = "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }
}
