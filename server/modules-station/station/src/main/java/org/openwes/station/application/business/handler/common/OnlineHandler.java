package org.openwes.station.application.business.handler.common;

import org.openwes.common.utils.exception.WmsException;
import org.openwes.common.utils.exception.code_enum.StationErrorDescEnum;
import org.openwes.station.api.constants.ApiCodeEnum;
import org.openwes.station.application.business.handler.IBusinessHandler;
import org.openwes.station.application.business.handler.event.OnlineEvent;
import org.openwes.station.domain.entity.WorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.domain.service.WorkStationService;
import org.openwes.station.infrastructure.remote.RemoteWorkStationService;
import org.openwes.wes.api.basic.constants.WorkStationStatusEnum;
import org.openwes.wes.api.basic.dto.WorkStationDTO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class OnlineHandler implements IBusinessHandler<OnlineEvent> {

    private final RemoteWorkStationService remoteWorkStationService;
    private final WorkStationService workStationService;
    private final WorkStationCacheRepository workStationRepository;

    @Override
    public void execute(OnlineEvent onlineEvent, Long workStationId) {

        WorkStationDTO workStationDTO = remoteWorkStationService.queryWorkStation(workStationId);
        WorkStationCache workStation = Optional.ofNullable(workStationService.initWorkStation(workStationDTO))
                .orElseThrow(() -> WmsException.throwWmsException(StationErrorDescEnum.STATION_ONLINE_OPERATION_TYPE_CAN_NOT_BE_NULL));

        WorkStationStatusEnum status = workStationDTO.getWorkStationStatus();
        if (status == WorkStationStatusEnum.PAUSED) {
            // A paused station keeps its mode and is still occupied on the WES side.
            // Re-entering it (e.g. after the Redis station cache was lost during a
            // restart) must resume it: the WES domain only allows OFFLINE -> ONLINE,
            // so calling online() here would fail and leave the station without a cache.
            remoteWorkStationService.resume(workStationId);
        } else if (status != WorkStationStatusEnum.ONLINE) {
            remoteWorkStationService.online(workStationId, onlineEvent.getWorkStationMode());
        }

        workStation.online(workStationDTO, onlineEvent);
        workStationRepository.save(workStation);
    }

    @Override
    public ApiCodeEnum getApiCode() {
        return ApiCodeEnum.ONLINE;
    }

    @Override
    public Class<OnlineEvent> getParameterClass() {
        return OnlineEvent.class;
    }
}
