package org.openwes.station.domain.entity;

import org.junit.jupiter.api.Test;
import org.openwes.station.api.model.PutWallArea;
import org.openwes.station.application.business.handler.event.OnlineEvent;
import org.openwes.wes.api.basic.constants.PutWallDisplayOrderEnum;
import org.openwes.wes.api.basic.constants.PutWallSlotStatusEnum;
import org.openwes.wes.api.basic.constants.WorkStationModeEnum;
import org.openwes.wes.api.basic.dto.PutWallDTO;
import org.openwes.wes.api.basic.dto.PutWallSlotDTO;
import org.openwes.wes.api.basic.dto.PutWallTagConfigDTO;
import org.openwes.wes.api.basic.dto.WorkStationConfigDTO;
import org.openwes.wes.api.basic.dto.WorkStationDTO;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class WorkStationCacheTest {

    @Test
    void online_copiesPutWallViewConfigIntoTheCache() {
        PutWallTagConfigDTO tagConfig = new PutWallTagConfigDTO();
        tagConfig.initialize();

        WorkStationConfigDTO.PickingStationConfigDTO pickingConfig = new WorkStationConfigDTO.PickingStationConfigDTO();
        pickingConfig.setPutWallTagConfig(tagConfig);
        pickingConfig.setLeftPutWallDisplayOrder(PutWallDisplayOrderEnum.RIGHT_TO_LEFT);
        WorkStationConfigDTO workStationConfig = new WorkStationConfigDTO();
        workStationConfig.setPickingStationConfig(pickingConfig);

        PutWallSlotDTO slot = new PutWallSlotDTO();
        slot.setPutWallSlotCode("PS-1");
        slot.setEnable(true);
        slot.setPutWallSlotStatus(PutWallSlotStatusEnum.IDLE);

        PutWallDTO putWall = new PutWallDTO();
        putWall.setPutWallCode("PW-1");
        putWall.setLocation("LEFT");
        putWall.setPutWallSlots(List.of(slot));

        WorkStationDTO dto = new WorkStationDTO();
        dto.setId(1L);
        dto.setStationCode("ST-1");
        dto.setWarehouseCode("WH-1");
        dto.setWorkStationMode(WorkStationModeEnum.PICKING);
        dto.setWorkStationConfig(workStationConfig);
        dto.setPutWalls(List.of(putWall));

        OnlineEvent event = new OnlineEvent();
        event.setWorkStationMode(WorkStationModeEnum.PICKING);

        WorkStationCache cache = new WorkStationCache();
        cache.online(dto, event);

        PutWallArea putWallArea = cache.getPutWallArea();
        assertNotNull(putWallArea);
        assertEquals("merge", putWallArea.getPutWallDisplayStyle());
        assertSame(tagConfig, putWallArea.getPutWallTagConfigDTO());
        assertNotNull(putWallArea.getPutWallTagConfigDTO().getWaitingBinding());
        assertEquals(PutWallDisplayOrderEnum.RIGHT_TO_LEFT, putWall.getDisplayOrder());
        assertTrue(putWall.isActive());
    }

    @Test
    void updateConfiguration_refreshesPutWallColors() {
        WorkStationCache cache = new WorkStationCache();
        PutWallArea putWallArea = new PutWallArea();

        PutWallDTO putWall = new PutWallDTO();
        putWall.setPutWallCode("PW-1");
        putWall.setPutWallSlots(List.of());
        putWallArea.setPutWallViews(List.of(putWall));
        cache.setPutWallArea(putWallArea);

        PutWallTagConfigDTO tagConfig = new PutWallTagConfigDTO();
        tagConfig.initialize();
        WorkStationConfigDTO.PickingStationConfigDTO pickingConfig = new WorkStationConfigDTO.PickingStationConfigDTO();
        pickingConfig.setPutWallTagConfig(tagConfig);
        WorkStationConfigDTO config = new WorkStationConfigDTO();
        config.setPickingStationConfig(pickingConfig);

        cache.updateConfiguration(config);

        assertSame(tagConfig, cache.getPutWallArea().getPutWallTagConfigDTO());
    }
}
