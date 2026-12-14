package org.openwes.station.domain.entity;

import org.junit.jupiter.api.Test;
import org.openwes.station.api.constants.ProcessStatusEnum;
import org.openwes.station.api.model.ArrivedContainerCache;
import org.openwes.station.api.model.PutWallArea;
import org.openwes.station.api.model.SkuArea;
import org.openwes.station.api.model.WorkLocationArea;
import org.openwes.wes.api.basic.constants.PageFieldEnum;
import org.openwes.wes.api.basic.constants.PutWallSlotStatusEnum;
import org.openwes.wes.api.basic.dto.PutWallDTO;
import org.openwes.wes.api.basic.dto.PutWallSlotDTO;
import org.openwes.wes.api.basic.dto.WorkStationConfigDTO;
import org.openwes.wes.api.main.data.dto.SkuMainDataDTO;
import org.openwes.wes.api.task.dto.OperationTaskDTO;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Guards the processTasks() call chain that feeds the station UI: scanning a SKU
 * must turn the bound slot into DISPATCH, expose the configured quantity field,
 * and highlight the source container slot. A refactor that drops one of these
 * refreshes makes the station UI silently render a blank wall.
 */
class OutboundWorkStationCacheTest {

    @Test
    void processTasks_marksDispatchSlotAndHighlightsTheSourceContainerSlot() {
        OutboundWorkStationCache cache = cacheWithBoundSlotAndProcessingContainer();

        cache.processTasks("SKU001");

        assertEquals("SKU001", cache.getSkuArea().getScanCode());

        PutWallSlotDTO slot = cache.getPutWallArea().getSlot("PS-1").orElseThrow();
        assertEquals(PutWallSlotStatusEnum.DISPATCH, slot.getPutWallSlotStatus());
        assertEquals(5, slot.getQtyDispatched());
        assertEquals("5", descValue(slot, PageFieldEnum.TO_BE_OPERATED_QTY));

        WorkLocationArea.WorkLocationSlot containerSlot = cache.getWorkLocationArea()
                .getWorkLocationViews().get(0).getWorkLocationSlots().get(0);
        assertEquals(Set.of("SLOT1"), containerSlot.getActiveSlotCodes());
        assertTrue(cache.getPutWallArea().getPutWallViews().get(0).isActive());
        assertEquals(org.openwes.station.api.constants.ChooseAreaEnum.PUT_WALL_AREA, cache.getChooseArea());
    }

    @Test
    void recalculateChooseArea_clearsStaleSelectionWhenNoWorkRemains() {
        OutboundWorkStationCache cache = cacheWithBoundSlotAndProcessingContainer();
        cache.getSkuArea().getOperationViews().clear();
        cache.setWorkLocationArea(new WorkLocationArea());
        cache.getWorkLocationArea().setWorkLocationViews(new ArrayList<>());
        cache.chooseArea(org.openwes.station.api.constants.ChooseAreaEnum.PUT_WALL_AREA);

        cache.recalculateChooseArea();

        org.junit.jupiter.api.Assertions.assertNull(cache.getChooseArea());
    }

    private OutboundWorkStationCache cacheWithBoundSlotAndProcessingContainer() {
        WorkStationConfigDTO.PageFieldConfig qtyField = new WorkStationConfigDTO.PageFieldConfig();
        qtyField.setFieldName(PageFieldEnum.TO_BE_OPERATED_QTY.getFieldName());
        qtyField.setFieldDesc(PageFieldEnum.TO_BE_OPERATED_QTY.getFieldDesc());
        qtyField.setDisplay(true);
        qtyField.setColor(PageFieldEnum.TO_BE_OPERATED_QTY.getColor());
        qtyField.setBold(PageFieldEnum.TO_BE_OPERATED_QTY.isBold());

        WorkStationConfigDTO.PickingStationConfigDTO pickingConfig = new WorkStationConfigDTO.PickingStationConfigDTO();
        pickingConfig.setPutWallSlotFields(List.of(qtyField));
        WorkStationConfigDTO workStationConfig = new WorkStationConfigDTO();
        workStationConfig.setPickingStationConfig(pickingConfig);

        PutWallSlotDTO putWallSlot = new PutWallSlotDTO();
        putWallSlot.setPutWallCode("PW-1");
        putWallSlot.setPutWallSlotCode("PS-1");
        putWallSlot.setEnable(true);
        putWallSlot.setPutWallSlotStatus(PutWallSlotStatusEnum.BOUND);

        PutWallDTO putWall = new PutWallDTO();
        putWall.setPutWallCode("PW-1");
        putWall.setPutWallSlots(List.of(putWallSlot));

        PutWallArea putWallArea = new PutWallArea();
        putWallArea.setPutWallViews(new ArrayList<>(List.of(putWall)));

        ArrivedContainerCache container = new ArrivedContainerCache();
        container.setContainerCode("CTN-1");
        container.setFace("FACE1");
        container.setLocationCode("LOC-CTN-1");
        container.setWorkLocationCode("JH01");
        container.setProcessStatus(ProcessStatusEnum.PROCESSING);

        WorkLocationArea.WorkLocationSlot locationSlot = new WorkLocationArea.WorkLocationSlot();
        locationSlot.setSlotCode("LOC-CTN-1");
        locationSlot.setWorkLocationCode("JH01");
        locationSlot.setEnable(true);
        locationSlot.setArrivedContainer(container);

        WorkLocationArea.WorkLocationView view = new WorkLocationArea.WorkLocationView();
        view.setWorkLocationCode("JH01");
        view.setWorkLocationType("ROBOT");
        view.setEnable(true);
        view.setWorkLocationSlots(new ArrayList<>(List.of(locationSlot)));

        WorkLocationArea workLocationArea = new WorkLocationArea();
        workLocationArea.setWorkLocationViews(new ArrayList<>(List.of(view)));

        SkuMainDataDTO skuMainData = new SkuMainDataDTO();
        skuMainData.setSkuCode("SKU001");

        OperationTaskDTO task = new OperationTaskDTO();
        task.setTargetLocationCode("PS-1");
        task.setSourceContainerCode("CTN-1");
        task.setSourceContainerFace("FACE1");
        task.setSourceContainerSlot("SLOT1");
        task.setRequiredQty(5);
        task.setOperatedQty(0);
        task.setAbnormalQty(0);

        SkuArea.SkuTaskInfo skuTaskInfo = new SkuArea.SkuTaskInfo();
        skuTaskInfo.setSkuMainDataDTO(skuMainData);
        skuTaskInfo.setOperationTaskDTOs(new ArrayList<>(List.of(task)));

        SkuArea skuArea = new SkuArea();
        skuArea.setOperationViews(new ArrayList<>(List.of(skuTaskInfo)));

        OutboundWorkStationCache cache = new OutboundWorkStationCache();
        cache.setId(1L);
        cache.setStationCode("ST-1");
        cache.setWarehouseCode("WH001");
        cache.setWorkStationConfig(workStationConfig);
        cache.setSkuArea(skuArea);
        cache.setPutWallArea(putWallArea);
        cache.setWorkLocationArea(workLocationArea);
        return cache;
    }

    private static String descValue(PutWallSlotDTO slot, PageFieldEnum pageField) {
        assertNotNull(slot.getPutWallSlotDesc(), "putWallSlotDesc should be populated");
        return slot.getPutWallSlotDesc().stream()
                .filter(desc -> pageField.getFieldName().equals(desc.getFieldName()))
                .map(WorkStationConfigDTO.PageFieldConfig::getFieldValue)
                .findFirst().orElse(null);
    }
}
