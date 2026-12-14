package org.openwes.station.application.business.handler.common.extension.outbound;


import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.collections4.CollectionUtils;
import org.openwes.station.api.model.Tip;
import org.openwes.station.api.constants.ChooseAreaEnum;
import org.openwes.station.application.business.model.EmptyContainerHandleTipData;
import org.openwes.station.application.business.handler.common.OperationTaskRefreshHandler;
import org.openwes.station.api.model.ArrivedContainerCache;
import org.openwes.station.domain.entity.OutboundWorkStationCache;
import org.openwes.station.domain.entity.WorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.infrastructure.remote.ContainerService;
import org.openwes.station.infrastructure.remote.EquipmentService;
import org.openwes.station.infrastructure.remote.TaskService;
import org.openwes.wes.api.basic.constants.WorkStationModeEnum;
import org.openwes.wes.api.basic.dto.ContainerDTO;
import org.openwes.wes.api.basic.dto.WorkStationConfigDTO;
import org.openwes.wes.api.ems.proxy.constants.ContainerOperationTypeEnum;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class OutboundOperationTaskRefreshHandlerExtension
        implements OperationTaskRefreshHandler.Extension {

    private final TaskService taskService;
    private final EquipmentService equipmentService;
    private final WorkStationCacheRepository workStationRepository;
    private final ContainerService containerService;

    @Override
    public void refresh(WorkStationCache workStationCache) {
        if (!(workStationCache instanceof OutboundWorkStationCache outboundCache)) {
            return;
        }

        if (outboundCache.getSkuArea() != null && outboundCache.getSkuArea().hasTasks()) {
            return;
        }

        List<ArrivedContainerCache> doneContainers = outboundCache.queryTasksAndReturnRemovedContainers(taskService);
        outboundCache.recalculateChooseArea();
        workStationRepository.save(outboundCache);

        if (CollectionUtils.isEmpty(doneContainers)) {
            return;
        }
        WorkStationConfigDTO workStationConfig = outboundCache.getWorkStationConfig();
        if (workStationConfig == null || !workStationConfig.getPickingStationConfig().isEmptyToteRecycle()) {
            equipmentService.containerLeave(doneContainers, ContainerOperationTypeEnum.LEAVE);
        }

        // for the async update container empty flag, sleep 300ms
        // causing when picking complete, then update container stock and container empty flag async
        // so we need to wait for async updating.
        // TODO remove this sleep using more elegant way
        try {
            Thread.sleep(300);
        } catch (InterruptedException e) {
            log.error("work station: {} after picking thread sleep error:", outboundCache.getId(), e);
            Thread.currentThread().interrupt();
        }

        ContainerDTO containerDTO = containerService.queryContainer(doneContainers.get(0).getContainerCode(),
                outboundCache.getWarehouseCode());

        if (containerDTO.isEmptyContainer()) {
            addTip(outboundCache, containerDTO.getContainerCode());
        } else {
            equipmentService.containerLeave(doneContainers, ContainerOperationTypeEnum.LEAVE);
        }
    }

    private void addTip(OutboundWorkStationCache workStationCache, String containerCode) {

        Tip tip = new Tip();
        tip.setTipType(Tip.TipTypeEnum.EMPTY_CONTAINER_HANDLE_TIP);
        tip.setType(Tip.TipShowTypeEnum.CONFIRM.getValue());
        tip.setTipCode(UUID.randomUUID().toString());
        // The client merges tip.data into the tip component's value object, so
        // data must be a JSON object — a bare string loses containerCode.
        // A typed POJO is required: the work station cache is persisted through
        // Spring Data Redis, which cannot map a JDK Map held in an Object field.
        tip.setData(new EmptyContainerHandleTipData(containerCode));

        workStationCache.addTip(tip);
        workStationCache.setChooseArea(ChooseAreaEnum.TIPS);
        workStationRepository.save(workStationCache);
    }

    @Override
    public WorkStationModeEnum getWorkStationMode() {
        return WorkStationModeEnum.PICKING;
    }

}
