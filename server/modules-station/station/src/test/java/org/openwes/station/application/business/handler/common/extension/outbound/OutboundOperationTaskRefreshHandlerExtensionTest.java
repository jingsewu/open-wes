package org.openwes.station.application.business.handler.common.extension.outbound;

import org.junit.jupiter.api.Test;
import org.openwes.station.api.model.ArrivedContainerCache;
import org.openwes.station.api.model.SkuArea;
import org.openwes.station.api.model.WorkLocationArea;
import org.openwes.station.application.business.model.EmptyContainerHandleTipData;
import org.openwes.station.domain.entity.OutboundWorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.infrastructure.remote.ContainerService;
import org.openwes.station.infrastructure.remote.EquipmentService;
import org.openwes.station.infrastructure.remote.TaskService;
import org.openwes.wes.api.basic.dto.ContainerDTO;
import org.openwes.wes.api.basic.dto.WorkStationConfigDTO;
import org.openwes.wes.api.task.constants.OperationTaskTypeEnum;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Guards the EMPTY_CONTAINER_HANDLE_TIP payload contract: the client spreads
 * {@code tip.data} into the tip component's value object, so the data must be a
 * JSON object carrying containerCode. A bare string made the handler dispatch
 * {@code containerCode: undefined} and the station rejected it with
 * "containerCode[null] 不得为空".
 */
class OutboundOperationTaskRefreshHandlerExtensionTest {

    @Test
    void refresh_emptyToteTip_publishesContainerCodeAsObjectForTheClient() {
        TaskService taskService = mock(TaskService.class);
        EquipmentService equipmentService = mock(EquipmentService.class);
        WorkStationCacheRepository workStationRepository = mock(WorkStationCacheRepository.class);
        ContainerService containerService = mock(ContainerService.class);

        OutboundWorkStationCache cache = new OutboundWorkStationCache();
        cache.setId(1L);
        cache.setWarehouseCode("WH001");
        cache.setSkuArea(new SkuArea());
        cache.setTips(new ArrayList<>());

        WorkStationConfigDTO config = new WorkStationConfigDTO();
        config.getPickingStationConfig().setEmptyToteRecycle(true);
        cache.setWorkStationConfig(config);

        ArrivedContainerCache container = new ArrivedContainerCache();
        container.setContainerCode("CTN001");
        container.setFace("A");
        container.setGroupCode("G1");
        container.init();

        WorkLocationArea.WorkLocationSlot slot = new WorkLocationArea.WorkLocationSlot();
        slot.setSlotCode("S1");
        slot.setWorkLocationCode("WL01");
        slot.setEnable(true);
        slot.setArrivedContainer(container);

        WorkLocationArea.WorkLocationView view = new WorkLocationArea.WorkLocationView();
        view.setWorkLocationCode("WL01");
        view.setEnable(true);
        view.setWorkLocationSlots(new ArrayList<>(List.of(slot)));

        WorkLocationArea area = new WorkLocationArea();
        area.setWorkLocationViews(new ArrayList<>(List.of(view)));
        cache.setWorkLocationArea(area);

        when(taskService.queryTasks(1L, "CTN001", "A", OperationTaskTypeEnum.PICKING))
                .thenReturn(List.of());
        ContainerDTO containerDTO = new ContainerDTO();
        containerDTO.setContainerCode("CTN001");
        containerDTO.setEmptyContainer(true);
        when(containerService.queryContainer("CTN001", "WH001")).thenReturn(containerDTO);

        new OutboundOperationTaskRefreshHandlerExtension(
                taskService, equipmentService, workStationRepository, containerService)
                .refresh(cache);

        assertEquals(1, cache.getTips().size());
        EmptyContainerHandleTipData tipData = (EmptyContainerHandleTipData) cache.getTips().get(0).getData();
        assertEquals("CTN001", tipData.getContainerCode());
    }
}
