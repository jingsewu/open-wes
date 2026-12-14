package org.openwes.station.api.model;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openwes.wes.api.basic.constants.PageFieldEnum;
import org.openwes.wes.api.basic.constants.PutWallDisplayOrderEnum;
import org.openwes.wes.api.basic.constants.PutWallSlotStatusEnum;
import org.openwes.wes.api.basic.dto.PutWallDTO;
import org.openwes.wes.api.basic.dto.PutWallSlotDTO;
import org.openwes.wes.api.basic.dto.PutWallTagConfigDTO;
import org.openwes.wes.api.basic.dto.WorkStationConfigDTO;
import org.openwes.wes.api.task.dto.OperationTaskDTO;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

class PutWallAreaTest {

    private PutWallArea putWallArea;

    @BeforeEach
    void setUp() {
        putWallArea = new PutWallArea();

        PutWallSlotDTO slot1 = new PutWallSlotDTO();
        slot1.setPutWallCode("PW-1");
        slot1.setPutWallSlotCode("PS-1");
        slot1.setEnable(true);
        slot1.setPutWallSlotStatus(PutWallSlotStatusEnum.BOUND);

        PutWallSlotDTO slot2 = new PutWallSlotDTO();
        slot2.setPutWallCode("PW-2");
        slot2.setPutWallSlotCode("PS-2");
        slot2.setEnable(true);
        slot2.setPutWallSlotStatus(PutWallSlotStatusEnum.WAITING_BINDING);

        PutWallDTO pw1 = new PutWallDTO();
        pw1.setPutWallCode("PW-1");
        pw1.setLocation("LEFT");
        pw1.setPutWallSlots(List.of(slot1));

        PutWallDTO pw2 = new PutWallDTO();
        pw2.setPutWallCode("PW-2");
        pw2.setLocation("RIGHT");
        pw2.setPutWallSlots(List.of(slot2));

        putWallArea.setPutWallViews(new ArrayList<>(List.of(pw1, pw2)));
        putWallArea.setActivePutWallCode("PW-1");
    }

    @Test
    void resetActivePutWall_switchesWhenCurrentDoesntMatch() {
        Set<String> processingSlotCodes = Set.of("PS-2");
        putWallArea.resetActivePutWall(processingSlotCodes);

        assertEquals("PW-2", putWallArea.getActivePutWallCode());
    }

    @Test
    void resetActivePutWall_keepsWhenCurrentMatches() {
        Set<String> processingSlotCodes = Set.of("PS-1");
        putWallArea.resetActivePutWall(processingSlotCodes);

        assertEquals("PW-1", putWallArea.getActivePutWallCode());
    }

    @Test
    void hasWaitingBindingSlots_checksEnabledOnly() {
        assertTrue(putWallArea.hasWaitingBindingSlots());

        // Disable the waiting_binding slot
        putWallArea.getPutWallViews().get(1).getPutWallSlots().get(0).setEnable(false);
        assertFalse(putWallArea.hasWaitingBindingSlots());
    }

    @Test
    void validatePicking_throwsOnIdle() {
        PutWallSlotDTO slot = new PutWallSlotDTO();
        slot.setPutWallSlotStatus(PutWallSlotStatusEnum.IDLE);

        assertThrows(IllegalStateException.class, () -> putWallArea.validatePicking(slot));
    }

    @Test
    void validatePicking_throwsOnWaitingBinding() {
        PutWallSlotDTO slot = new PutWallSlotDTO();
        slot.setPutWallSlotStatus(PutWallSlotStatusEnum.WAITING_BINDING);

        assertThrows(IllegalStateException.class, () -> putWallArea.validatePicking(slot));
    }

    @Test
    void validatePicking_throwsOnWaitingSeal() {
        PutWallSlotDTO slot = new PutWallSlotDTO();
        slot.setPutWallSlotStatus(PutWallSlotStatusEnum.WAITING_SEAL);

        assertThrows(IllegalStateException.class, () -> putWallArea.validatePicking(slot));
    }

    // ---- view config removed from the old view layer (commit 9de5f219) ----

    @Test
    void applyConfig_copiesTagConfigDisplayStyleAndOrders() {
        PutWallTagConfigDTO tagConfig = new PutWallTagConfigDTO();
        tagConfig.initialize();

        WorkStationConfigDTO config = new WorkStationConfigDTO();
        WorkStationConfigDTO.PickingStationConfigDTO pickingConfig = new WorkStationConfigDTO.PickingStationConfigDTO();
        pickingConfig.setPutWallTagConfig(tagConfig);
        pickingConfig.setLeftPutWallDisplayOrder(PutWallDisplayOrderEnum.RIGHT_TO_LEFT);
        config.setPickingStationConfig(pickingConfig);

        putWallArea.applyConfig(config);

        assertEquals("merge", putWallArea.getPutWallDisplayStyle());
        assertSame(tagConfig, putWallArea.getPutWallTagConfigDTO());
        assertEquals(PutWallDisplayOrderEnum.RIGHT_TO_LEFT,
                putWallArea.getPutWallViews().get(0).getDisplayOrder());
        assertTrue(putWallArea.getPutWallViews().get(0).isActive());
    }

    @Test
    void applyConfig_initializesTagConfigWhenMissing() {
        WorkStationConfigDTO.PickingStationConfigDTO pickingConfig = new WorkStationConfigDTO.PickingStationConfigDTO();
        WorkStationConfigDTO config = new WorkStationConfigDTO();
        config.setPickingStationConfig(pickingConfig);

        putWallArea.applyConfig(config);

        assertNotNull(putWallArea.getPutWallTagConfigDTO().getWaitingBinding());
        assertNotNull(putWallArea.getPutWallTagConfigDTO().getDispatch());
    }

    @Test
    void refreshDispatchInfo_buildsConfiguredDescriptionsAndMarksDispatch() {
        OperationTaskDTO task1 = task("PS-1", 2, 5, 1, 0);
        OperationTaskDTO task2 = task("PS-1", 9, 7, 2, 1);

        putWallArea.refreshDispatchInfo(List.of(task1, task2), configWith(
                field(PageFieldEnum.REQUIRED_QTY, true),
                field(PageFieldEnum.TO_BE_OPERATED_QTY, true),
                field(PageFieldEnum.MAX_PRIORITY, false)));

        PutWallSlotDTO slot = putWallArea.getSlot("PS-1").orElseThrow();
        assertEquals(PutWallSlotStatusEnum.DISPATCH, slot.getPutWallSlotStatus());
        assertEquals(12, slot.getQtyDispatched());
        assertEquals(2, slot.getPutWallSlotDesc().size());
        assertEquals("12", valueOf(slot, PageFieldEnum.REQUIRED_QTY));
        // (5 - 1 - 0) + (7 - 2 - 1) = 8
        assertEquals("8", valueOf(slot, PageFieldEnum.TO_BE_OPERATED_QTY));
        assertNull(valueOf(slot, PageFieldEnum.MAX_PRIORITY));
    }

    @Test
    void refreshDispatchInfo_clearsDescriptionWhenNoTasksRemain() {
        putWallArea.refreshDispatchInfo(List.of(task("PS-1", 2, 5, 0, 0)),
                configWith(field(PageFieldEnum.TO_BE_OPERATED_QTY, true)));

        putWallArea.refreshDispatchInfo(Collections.emptyList(), configWith(
                field(PageFieldEnum.TO_BE_OPERATED_QTY, true)));

        PutWallSlotDTO slot = putWallArea.getSlot("PS-1").orElseThrow();
        assertNull(slot.getPutWallSlotDesc());
        assertNull(slot.getQtyDispatched());
    }

    @Test
    void refreshDispatchInfo_revertsStaleDispatchToBoundWhenSlotHasNoTasks() {
        putWallArea.refreshDispatchInfo(List.of(task("PS-1", 2, 5, 0, 0)),
                configWith(field(PageFieldEnum.TO_BE_OPERATED_QTY, true)));
        assertEquals(PutWallSlotStatusEnum.DISPATCH,
                putWallArea.getSlot("PS-1").orElseThrow().getPutWallSlotStatus());

        putWallArea.refreshDispatchInfo(Collections.emptyList(),
                configWith(field(PageFieldEnum.TO_BE_OPERATED_QTY, true)));

        PutWallSlotDTO slot = putWallArea.getSlot("PS-1").orElseThrow();
        assertEquals(PutWallSlotStatusEnum.BOUND, slot.getPutWallSlotStatus());
        assertNull(slot.getPutWallSlotDesc());
        assertNull(slot.getQtyDispatched());
    }

    @Test
    void applySnapshot_clearsDispatchDescriptionWhenStatusLeavesDispatch() {
        putWallArea.refreshDispatchInfo(List.of(task("PS-1", 2, 5, 0, 0)),
                configWith(field(PageFieldEnum.TO_BE_OPERATED_QTY, true)));

        PutWallSlotDTO snapshot = new PutWallSlotDTO();
        snapshot.setPutWallSlotCode("PS-1");
        snapshot.setPutWallSlotStatus(PutWallSlotStatusEnum.WAITING_SEAL);
        putWallArea.applySnapshot(snapshot);

        PutWallSlotDTO slot = putWallArea.getSlot("PS-1").orElseThrow();
        assertEquals(PutWallSlotStatusEnum.WAITING_SEAL, slot.getPutWallSlotStatus());
        assertNull(slot.getPutWallSlotDesc());
        assertNull(slot.getQtyDispatched());
    }

    private static WorkStationConfigDTO configWith(WorkStationConfigDTO.PageFieldConfig... fields) {
        WorkStationConfigDTO.PickingStationConfigDTO pickingConfig = new WorkStationConfigDTO.PickingStationConfigDTO();
        pickingConfig.setPutWallSlotFields(List.of(fields));
        WorkStationConfigDTO config = new WorkStationConfigDTO();
        config.setPickingStationConfig(pickingConfig);
        return config;
    }

    private static WorkStationConfigDTO.PageFieldConfig field(PageFieldEnum pageField, boolean display) {
        WorkStationConfigDTO.PageFieldConfig field = new WorkStationConfigDTO.PageFieldConfig();
        field.setFieldName(pageField.getFieldName());
        field.setFieldDesc(pageField.getFieldDesc());
        field.setDisplay(display);
        field.setColor(pageField.getColor());
        field.setBold(pageField.isBold());
        return field;
    }

    private static OperationTaskDTO task(String targetSlot, int priority, int requiredQty, int operatedQty, int abnormalQty) {
        OperationTaskDTO task = new OperationTaskDTO();
        task.setTargetLocationCode(targetSlot);
        task.setPriority(priority);
        task.setRequiredQty(requiredQty);
        task.setOperatedQty(operatedQty);
        task.setAbnormalQty(abnormalQty);
        return task;
    }

    private static String valueOf(PutWallSlotDTO slot, PageFieldEnum pageField) {
        if (slot.getPutWallSlotDesc() == null) {
            return null;
        }
        return slot.getPutWallSlotDesc().stream()
                .filter(desc -> pageField.getFieldName().equals(desc.getFieldName()))
                .map(WorkStationConfigDTO.PageFieldConfig::getFieldValue)
                .findFirst().orElse(null);
    }
}
