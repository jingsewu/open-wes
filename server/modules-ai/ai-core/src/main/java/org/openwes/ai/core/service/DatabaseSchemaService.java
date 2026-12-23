package org.openwes.ai.core.service;

import org.openwes.ai.api.dto.AnalysisResult;
import org.openwes.ai.core.domain.DatabaseSchema;

import java.sql.SQLException;
import java.util.List;
import java.util.Map;

public interface DatabaseSchemaService {

    DatabaseSchema extractSchema() throws SQLException;

    List<AnalysisResult.ColumnMetadata> getColumnMetadata(String sql);

    List<Map<String, Object>> executeSql(String sql);
}
