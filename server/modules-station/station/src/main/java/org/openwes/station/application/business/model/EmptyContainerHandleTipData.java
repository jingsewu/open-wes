package org.openwes.station.application.business.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Payload of the EMPTY_CONTAINER_HANDLE_TIP.
 *
 * <p>The client spreads {@code tip.data} into the tip component's value object,
 * so the payload must serialize to a JSON object carrying containerCode. A JDK
 * Map cannot be used here: the work station cache is persisted through Spring
 * Data Redis, whose mapping context tries to introspect Map internals and fails
 * under the module system.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class EmptyContainerHandleTipData {
    private String containerCode;
}
