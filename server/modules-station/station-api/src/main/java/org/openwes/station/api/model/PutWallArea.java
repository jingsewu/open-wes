package org.openwes.station.api.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.apache.commons.collections4.CollectionUtils;
import org.apache.commons.lang3.StringUtils;
import org.openwes.wes.api.basic.constants.PageFieldEnum;
import org.openwes.wes.api.basic.constants.PutWallLocationEnum;
import org.openwes.wes.api.basic.constants.PutWallSlotStatusEnum;
import org.openwes.wes.api.basic.dto.PutWallDTO;
import org.openwes.wes.api.basic.dto.PutWallSlotDTO;
import org.openwes.wes.api.basic.dto.PutWallTagConfigDTO;
import org.openwes.wes.api.basic.dto.WorkStationConfigDTO;
import org.openwes.wes.api.task.dto.OperationTaskDTO;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PutWallArea {
    private String activePutWallCode;
    private String inputPutWallSlot;
    private String putWallDisplayStyle;
    private PutWallTagConfigDTO putWallTagConfigDTO = new PutWallTagConfigDTO();
    private List<PutWallDTO> putWallViews;

    public void input(String slotCode) {
        this.inputPutWallSlot = slotCode;
    }

    public void clearInput() {
        this.inputPutWallSlot = null;
    }

    public void setActivePutWallCode(String activePutWallCode) {
        this.activePutWallCode = activePutWallCode;
        syncActiveWall();
    }

    public void resetActivePutWall(Set<String> processingSlotCodes) {
        if (putWallViews == null) return;
        boolean match = putWallViews.stream()
                .flatMap(pw -> pw.getPutWallSlots().stream())
                .anyMatch(slot -> StringUtils.equals(this.activePutWallCode, slot.getPutWallCode())
                        && processingSlotCodes.contains(slot.getPutWallSlotCode()));
        if (!match) {
            this.activePutWallCode = putWallViews.stream()
                    .flatMap(pw -> pw.getPutWallSlots().stream())
                    .filter(slot -> processingSlotCodes.contains(slot.getPutWallSlotCode()))
                    .map(PutWallSlotDTO::getPutWallCode)
                    .findAny().orElse(null);
        }
        syncActiveWall();
    }

    private void syncActiveWall() {
        if (putWallViews == null) return;
        putWallViews.forEach(pw -> pw.setActive(StringUtils.equals(pw.getPutWallCode(), this.activePutWallCode)));
    }

    public boolean hasWaitingBindingSlots() {
        if (putWallViews == null) return false;
        return putWallViews.stream()
                .flatMap(pw -> pw.getPutWallSlots().stream())
                .filter(PutWallSlotDTO::isEnable)
                .anyMatch(slot -> PutWallSlotStatusEnum.WAITING_BINDING == slot.getPutWallSlotStatus());
    }

    /**
     * Copy the work station configuration that feeds the put wall view into the cache.
     * This composition used to happen in the removed view layer; the cache is now the
     * API response, so it must carry the tag colors, display style and wall ordering.
     */
    public void applyConfig(WorkStationConfigDTO workStationConfig) {
        WorkStationConfigDTO.PickingStationConfigDTO pickingConfig = workStationConfig.getPickingStationConfig();
        this.putWallDisplayStyle = "merge";

        PutWallTagConfigDTO tagConfig = pickingConfig.getPutWallTagConfig();
        if (tagConfig == null) {
            tagConfig = new PutWallTagConfigDTO();
            tagConfig.initialize();
        }
        this.putWallTagConfigDTO = tagConfig;

        if (putWallViews == null) return;
        if (StringUtils.isEmpty(activePutWallCode)) {
            putWallViews.forEach(putWall -> putWall.setActive(true));
        } else {
            syncActiveWall();
        }
        putWallViews.forEach(putWall -> {
            if (PutWallLocationEnum.LEFT.name().equals(putWall.getLocation())) {
                putWall.setDisplayOrder(pickingConfig.getLeftPutWallDisplayOrder());
            } else if (PutWallLocationEnum.RIGHT.name().equals(putWall.getLocation())) {
                putWall.setDisplayOrder(pickingConfig.getRightPutWallDisplayOrder());
            }
        });
    }

    /**
     * Rebuild the per-slot task descriptions from the current processing tasks,
     * mirroring what the removed view layer did: BOUND slots holding processing
     * tasks become DISPATCH (待分拨), and each such slot shows its configured fields
     * (quantity / priority). Slots without processing tasks lose their description.
     */
    public void refreshDispatchInfo(List<OperationTaskDTO> processingTasks, WorkStationConfigDTO workStationConfig) {
        if (putWallViews == null) return;

        Map<String, List<OperationTaskDTO>> tasksBySlot = tasksOfCurrentContainer(processingTasks).stream()
                .filter(task -> StringUtils.isNotEmpty(task.getTargetLocationCode()))
                .collect(Collectors.groupingBy(OperationTaskDTO::getTargetLocationCode));

        putWallViews.stream()
                .flatMap(putWall -> putWall.getPutWallSlots().stream())
                .forEach(slot -> {
                    List<OperationTaskDTO> tasks = tasksBySlot.get(slot.getPutWallSlotCode());
                    if (CollectionUtils.isEmpty(tasks)) {
                        slot.setPutWallSlotDesc(null);
                        slot.setQtyDispatched(null);
                        return;
                    }
                    if (PutWallSlotStatusEnum.BOUND == slot.getPutWallSlotStatus()) {
                        slot.setPutWallSlotStatus(PutWallSlotStatusEnum.DISPATCH);
                    }
                    slot.setQtyDispatched(tasks.stream().mapToInt(OperationTaskDTO::getRequiredQty).sum());
                    slot.setPutWallSlotDesc(buildPutWallSlotDesc(workStationConfig, tasks));
                });
    }

    /**
     * The view layer only described the tasks of the container slot currently being
     * picked; keep that behaviour so quantities from other containers are not mixed in.
     */
    private List<OperationTaskDTO> tasksOfCurrentContainer(List<OperationTaskDTO> processingTasks) {
        if (CollectionUtils.isEmpty(processingTasks)) {
            return Collections.emptyList();
        }
        String currentSourceSlot = processingTasks.get(0).getSourceContainerSlot();
        if (StringUtils.isEmpty(currentSourceSlot)) {
            return processingTasks;
        }
        return processingTasks.stream()
                .filter(task -> currentSourceSlot.equals(task.getSourceContainerSlot()))
                .toList();
    }

    private List<WorkStationConfigDTO.PageFieldConfig> buildPutWallSlotDesc(
            WorkStationConfigDTO workStationConfig, List<OperationTaskDTO> tasks) {
        if (workStationConfig == null) {
            return Collections.emptyList();
        }
        List<WorkStationConfigDTO.PageFieldConfig> fields =
                workStationConfig.getPickingStationConfig().getPutWallSlotFields();
        if (CollectionUtils.isEmpty(fields)) {
            return Collections.emptyList();
        }
        return fields.stream()
                .filter(WorkStationConfigDTO.PageFieldConfig::isDisplay)
                .map(field -> toPutWallSlotDesc(field, tasks))
                .toList();
    }

    private WorkStationConfigDTO.PageFieldConfig toPutWallSlotDesc(
            WorkStationConfigDTO.PageFieldConfig pageFieldConfig, List<OperationTaskDTO> tasks) {
        WorkStationConfigDTO.PageFieldConfig slotField = new WorkStationConfigDTO.PageFieldConfig();
        slotField.setFieldName(pageFieldConfig.getFieldName());
        slotField.setFieldDesc(pageFieldConfig.getFieldDesc());
        slotField.setDisplay(pageFieldConfig.isDisplay());
        slotField.setColor(pageFieldConfig.getColor());
        slotField.setBold(pageFieldConfig.isBold());

        if (PageFieldEnum.MAX_PRIORITY.getFieldName().equals(slotField.getFieldName())) {
            int maxPriority = tasks.stream()
                    .map(OperationTaskDTO::getPriority)
                    .filter(Objects::nonNull)
                    .max(Integer::compareTo)
                    .orElse(0);
            slotField.setFieldValue(String.valueOf(maxPriority));
        } else if (PageFieldEnum.REQUIRED_QTY.getFieldName().equals(slotField.getFieldName())) {
            slotField.setFieldValue(String.valueOf(tasks.stream()
                    .mapToInt(OperationTaskDTO::getRequiredQty).sum()));
        } else if (PageFieldEnum.TO_BE_OPERATED_QTY.getFieldName().equals(slotField.getFieldName())) {
            slotField.setFieldValue(String.valueOf(tasks.stream()
                    .mapToInt(OperationTaskDTO::getToBeOperatedQty).sum()));
        } else if (PageFieldEnum.OPERATED_QTY.getFieldName().equals(slotField.getFieldName())) {
            slotField.setFieldValue(String.valueOf(tasks.stream()
                    .mapToInt(OperationTaskDTO::getOperatedQty).sum()));
        }
        return slotField;
    }

    /**
     * Apply a snapshot of a slot's state to the put wall area.
     * This method has zero business logic — it copies fields from the incoming DTO
     * to the matching slot in the cache. The DTO is treated as the source of truth.
     */
    public void applySnapshot(PutWallSlotDTO slotDTO) {
        getSlot(slotDTO.getPutWallSlotCode()).ifPresent(slot -> {
            slot.setPutWallSlotStatus(slotDTO.getPutWallSlotStatus());
            slot.setPickingOrderId(slotDTO.getPickingOrderId());
            slot.setTransferContainerCode(slotDTO.getTransferContainerCode());
            slot.setTransferContainerRecordId(slotDTO.getTransferContainerRecordId());
            if (PutWallSlotStatusEnum.DISPATCH == slotDTO.getPutWallSlotStatus()) {
                slot.setQtyDispatched(slotDTO.getQtyDispatched());
            } else {
                // The ordered task fields are only valid while the slot is DISPATCH.
                slot.setQtyDispatched(null);
                slot.setPutWallSlotDesc(null);
            }
        });
    }

    public Optional<PutWallSlotDTO> getSlot(String putWallSlotCode) {
        if (putWallViews == null) return Optional.empty();
        return putWallViews.stream()
                .flatMap(pw -> pw.getPutWallSlots().stream())
                .filter(slot -> StringUtils.equals(slot.getPutWallSlotCode(), putWallSlotCode))
                .findFirst();
    }

    public void validatePicking(PutWallSlotDTO putWallSlot) {
        if (putWallSlot.getPutWallSlotStatus() == PutWallSlotStatusEnum.IDLE) {
            throw new IllegalStateException("put wall slot is idle, please waiting order dispatched");
        }
        if (putWallSlot.getPutWallSlotStatus() == PutWallSlotStatusEnum.WAITING_BINDING) {
            throw new IllegalStateException("put wall slot wait binding, please bound first");
        }
        if (putWallSlot.getPutWallSlotStatus() == PutWallSlotStatusEnum.WAITING_SEAL) {
            throw new IllegalStateException("put wall slot wait sealing, please seal first");
        }
    }
}
