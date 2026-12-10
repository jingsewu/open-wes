package org.openwes.station.application.business.handler.common;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.openwes.station.application.business.handler.event.OnlineEvent;
import org.openwes.station.domain.entity.WorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.domain.service.impl.WorkStationServiceImpl;
import org.openwes.station.infrastructure.remote.RemoteWorkStationService;
import org.openwes.wes.api.basic.constants.WorkStationModeEnum;
import org.openwes.wes.api.basic.constants.WorkStationStatusEnum;
import org.openwes.wes.api.basic.dto.WorkStationConfigDTO;
import org.openwes.wes.api.basic.dto.WorkStationDTO;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Guards the recovery path of ONLINE after the station cache was lost (station
 * server restart, Redis flush). A PAUSED station cannot go through the WES
 * {@code online()} transition (OFFLINE -> ONLINE only), it must be resumed.
 */
class OnlineHandlerTest {

    private final RemoteWorkStationService remoteWorkStationService = mock(RemoteWorkStationService.class);
    private final WorkStationCacheRepository workStationRepository = mock(WorkStationCacheRepository.class);
    private final OnlineHandler handler = new OnlineHandler(
            remoteWorkStationService,
            new WorkStationServiceImpl(null),
            workStationRepository);

    @Test
    void pausedStation_resumesInsteadOfOnlineAndRebuildsTheCache() {
        when(remoteWorkStationService.queryWorkStation(1L))
                .thenReturn(workStation(WorkStationStatusEnum.PAUSED, WorkStationModeEnum.PICKING));

        handler.execute(pickingEvent(), 1L);

        verify(remoteWorkStationService).resume(1L);
        verify(remoteWorkStationService, never()).online(any(), any());

        WorkStationCache saved = savedCache();
        assertEquals(WorkStationStatusEnum.ONLINE, saved.getWorkStationStatus());
        assertEquals(WorkStationModeEnum.PICKING, saved.getWorkStationMode());
    }

    @Test
    void offlineStation_goesOnlineWithTheRequestedMode() {
        when(remoteWorkStationService.queryWorkStation(1L))
                .thenReturn(workStation(WorkStationStatusEnum.OFFLINE, null));

        handler.execute(pickingEvent(), 1L);

        verify(remoteWorkStationService).online(1L, WorkStationModeEnum.PICKING);
        verify(remoteWorkStationService, never()).resume(any());

        WorkStationCache saved = savedCache();
        assertEquals(WorkStationStatusEnum.ONLINE, saved.getWorkStationStatus());
        assertEquals(WorkStationModeEnum.PICKING, saved.getWorkStationMode());
    }

    @Test
    void onlineStation_onlyRebuildsTheCache() {
        when(remoteWorkStationService.queryWorkStation(1L))
                .thenReturn(workStation(WorkStationStatusEnum.ONLINE, WorkStationModeEnum.PICKING));

        handler.execute(pickingEvent(), 1L);

        verify(remoteWorkStationService, never()).online(any(), any());
        verify(remoteWorkStationService, never()).resume(any());
        assertEquals(WorkStationStatusEnum.ONLINE, savedCache().getWorkStationStatus());
    }

    private WorkStationCache savedCache() {
        ArgumentCaptor<WorkStationCache> captor = ArgumentCaptor.forClass(WorkStationCache.class);
        verify(workStationRepository).save(captor.capture());
        return captor.getValue();
    }

    private WorkStationDTO workStation(WorkStationStatusEnum status, WorkStationModeEnum mode) {
        WorkStationDTO dto = new WorkStationDTO();
        dto.setId(1L);
        dto.setStationCode("ST001");
        dto.setWarehouseCode("WH001");
        dto.setWarehouseAreaId(1L);
        dto.setWorkStationStatus(status);
        dto.setWorkStationMode(mode);

        WorkStationConfigDTO config = new WorkStationConfigDTO();
        config.setPickingStationConfig(new WorkStationConfigDTO.PickingStationConfigDTO());
        dto.setWorkStationConfig(config);
        dto.setPutWalls(List.of());
        return dto;
    }

    private OnlineEvent pickingEvent() {
        OnlineEvent event = new OnlineEvent();
        event.setWorkStationMode(WorkStationModeEnum.PICKING);
        return event;
    }
}
