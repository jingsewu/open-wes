package org.openwes.station.application.business.handler.common;

import com.google.common.collect.Sets;
import lombok.RequiredArgsConstructor;
import org.openwes.station.api.constants.ApiCodeEnum;
import org.openwes.station.application.business.handler.IBusinessHandler;
import org.openwes.station.application.business.handler.event.EmptyContainerHandleEvent;
import org.openwes.station.api.model.ArrivedContainerCache;
import org.openwes.station.api.model.Tip;
import org.openwes.station.domain.entity.WorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.domain.service.WorkStationService;
import org.openwes.station.infrastructure.remote.ContainerService;
import org.openwes.station.infrastructure.remote.EquipmentService;
import org.openwes.wes.api.ems.proxy.constants.ContainerOperationTypeEnum;
import org.springframework.stereotype.Service;

import java.util.List;

import static org.openwes.station.api.constants.ApiCodeEnum.EMPTY_CONTAINER_HANDLE;

@Service
@RequiredArgsConstructor
public class EmptyContainerHandler implements IBusinessHandler<EmptyContainerHandleEvent> {

    private final ContainerService containerService;
    private final WorkStationService workStationService;
    private final EquipmentService equipmentService;
    private final WorkStationCacheRepository workStationCacheRepository;

    @Override
    public void execute(EmptyContainerHandleEvent event, Long workStationId) {

        WorkStationCache workStationCache = workStationService.getOrThrow(workStationId);

        if (event.getContainerOperationType() == ContainerOperationTypeEnum.MOVE_OUT) {
            containerService.moveOutside(workStationCache.getWarehouseCode(), Sets.newHashSet(event.getContainerCode()));
        }

        List<ArrivedContainerCache> leavingContainers = workStationCache.getWorkLocationArea().getAllContainers()
                .stream().filter(v -> v.getContainerCode().equals(event.getContainerCode())).toList();
        // The empty container is removed from the work location area when the tip
        // is created, so the list is usually empty here. containerLeave() requires
        // at least one element and must not be called with an empty list.
        if (!leavingContainers.isEmpty()) {
            equipmentService.containerLeave(leavingContainers, ContainerOperationTypeEnum.MOVE_OUT);
        }

        workStationCache.getWorkLocationArea().removeContainer(event.getContainerCode());
        workStationCache.closeTipsOfType(Tip.TipTypeEnum.EMPTY_CONTAINER_HANDLE_TIP);
        workStationCacheRepository.save(workStationCache);
    }

    @Override
    public ApiCodeEnum getApiCode() {
        return EMPTY_CONTAINER_HANDLE;
    }

    @Override
    public Class<EmptyContainerHandleEvent> getParameterClass() {
        return EmptyContainerHandleEvent.class;
    }
}
