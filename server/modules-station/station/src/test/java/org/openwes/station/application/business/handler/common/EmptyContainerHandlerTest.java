package org.openwes.station.application.business.handler.common;

import com.google.common.collect.Sets;
import org.junit.jupiter.api.Test;
import org.openwes.station.api.model.Tip;
import org.openwes.station.api.model.WorkLocationArea;
import org.openwes.station.application.business.handler.event.EmptyContainerHandleEvent;
import org.openwes.station.domain.entity.WorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.domain.service.WorkStationService;
import org.openwes.station.infrastructure.remote.ContainerService;
import org.openwes.station.infrastructure.remote.EquipmentService;
import org.openwes.wes.api.ems.proxy.constants.ContainerOperationTypeEnum;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Guards the empty-container tip handling: the container is already removed from
 * the work location area when the tip is created, so containerLeave() must be
 * skipped for the empty list (it calls iterator().next()), and the tip must be
 * closed after the operation otherwise the modal stays open forever.
 */
class EmptyContainerHandlerTest {

    @Test
    void moveOut_skipsContainerLeaveWhenContainerAlreadyLeftAndClosesTip() {
        ContainerService containerService = mock(ContainerService.class);
        WorkStationService workStationService = mock(WorkStationService.class);
        EquipmentService equipmentService = mock(EquipmentService.class);
        WorkStationCacheRepository workStationRepository = mock(WorkStationCacheRepository.class);

        WorkStationCache cache = new WorkStationCache();
        cache.setId(1L);
        cache.setWarehouseCode("WH001");
        cache.setWorkLocationArea(new WorkLocationArea());

        Tip tip = new Tip();
        tip.setTipType(Tip.TipTypeEnum.EMPTY_CONTAINER_HANDLE_TIP);
        tip.setType(Tip.TipShowTypeEnum.CONFIRM.getValue());
        tip.setTipCode("tip-1");
        cache.setTips(new ArrayList<>(List.of(tip)));

        when(workStationService.getOrThrow(1L)).thenReturn(cache);

        EmptyContainerHandleEvent event = new EmptyContainerHandleEvent();
        event.setContainerCode("CTN001");
        event.setContainerOperationType(ContainerOperationTypeEnum.MOVE_OUT);

        new EmptyContainerHandler(containerService, workStationService, equipmentService, workStationRepository)
                .execute(event, 1L);

        verify(containerService).moveOutside("WH001", Sets.newHashSet("CTN001"));
        verify(equipmentService, never()).containerLeave(any(), any());
        verify(workStationRepository).save(cache);
        assertTrue(cache.getTips().isEmpty());
    }
}
