package org.openwes.station.infrastructure.remote;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.openwes.common.utils.base.BaseWebsocketMessage;
import org.openwes.common.utils.constants.RedisConstants;
import org.openwes.common.utils.utils.JsonUtils;
import org.openwes.mq.redis.RedisListener;
import org.openwes.station.api.constants.ApiCodeEnum;
import org.openwes.station.application.PtlApiImpl;
import org.openwes.station.application.executor.HandlerExecutor;
import org.openwes.station.controller.websocket.cluster.WebsocketMessageListenerUtils;
import org.openwes.station.controller.websocket.controller.StationWebSocketController;
import org.openwes.station.domain.entity.WorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.domain.service.WorkStationService;
import org.openwes.wes.api.basic.dto.PutWallSlotDTO;
import org.openwes.wes.api.basic.dto.WorkStationConfigDTO;
import org.openwes.wes.api.basic.event.PutWallAssignOrderEvent;
import org.openwes.wes.api.basic.event.PutWallRemindSealContainerEvent;
import org.openwes.wes.api.ems.proxy.dto.ContainerArrivedEvent;
import org.openwes.wes.api.print.dto.PrintContentDTO;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class WorkStationMqConsumer {

    private final WorkStationService workStationService;
    private final WorkStationCacheRepository workStationCacheRepository;
    private final PtlApiImpl ptlService;
    private final WebsocketMessageListenerUtils sseMessageListenerUtils;
    private final HandlerExecutor handlerExecutor;

    @RedisListener(topic = RedisConstants.STATION_LISTEN_CONTAINER_ARRIVED, type = ContainerArrivedEvent.class)
    public void listenContainerArrived(String topic, ContainerArrivedEvent containerArrivedEvent) {
        if (containerArrivedEvent == null) {
            return;
        }

        WorkStationCache workStation = workStationService.getWorkStation(containerArrivedEvent.getWorkStationId());
        if (workStation == null) {
            return;
        }

        handlerExecutor.execute(ApiCodeEnum.CONTAINER_ARRIVED, JsonUtils.obj2String(containerArrivedEvent),
                containerArrivedEvent.getWorkStationId());
    }

    @RedisListener(topic = RedisConstants.STATION_LISTEN_WORK_STATION_CONFIG_UPDATE, type = WorkStationConfigDTO.class)
    public void listenWorkStationConfigUpdated(String topic, WorkStationConfigDTO workStationConfigDTO) {
        if (workStationConfigDTO == null) {
            return;
        }

        WorkStationCache workStation = workStationService.getWorkStation(workStationConfigDTO.getWorkStationId());
        if (workStation == null) {
            return;
        }

        workStation.updateConfiguration(workStationConfigDTO);
        workStationCacheRepository.save(workStation);
    }

    @RedisListener(topic = RedisConstants.STATION_LISTEN_ORDER_ASSIGNED, type = PutWallAssignOrderEvent.class)
    public void listenOrderAssigned(String topic, PutWallAssignOrderEvent event) {

        if (event == null) {
            return;
        }

        WorkStationCache workStation = workStationService.getWorkStation(event.getWorkStationId());
        if (workStation == null) {
            return;
        }

        PutWallSlotDTO slotSnapshot = PutWallSlotDTO.builder()
                .putWallSlotCode(event.getPutWallSlotCode())
                .putWallSlotStatus(event.getPutWallSlotStatus())
                .pickingOrderId(event.getPickingOrderId())
                .build();

        workStation.getPutWallArea().applySnapshot(slotSnapshot);
        workStation.recalculateChooseArea();
        workStationCacheRepository.save(workStation);

        ptlService.reminderBind(event.getWorkStationId(), event.getPtlTag());

        sseMessageListenerUtils.noticeWorkStationVOChanged(event.getWorkStationId());
    }

    @RedisListener(topic = RedisConstants.STATION_LISTEN_REMIND_TO_SEAL_CONTAINER)
    public void listenRemindToSealContainer(String topic, PutWallRemindSealContainerEvent event) {

        if (event == null) {
            return;
        }

        WorkStationCache workStation = workStationService.getWorkStation(event.getWorkStationId());
        if (workStation == null) {
            return;
        }

        PutWallSlotDTO slotSnapshot = PutWallSlotDTO.builder()
                .putWallSlotCode(event.getPutWallSlotCode())
                .putWallSlotStatus(event.getPutWallSlotStatus())
                .build();

        workStation.getPutWallArea().applySnapshot(slotSnapshot);
        workStation.recalculateChooseArea();
        workStationCacheRepository.save(workStation);

        ptlService.reminderSeal(workStation.getId(), event.getPtlTag());

        sseMessageListenerUtils.noticeWorkStationVOChanged(workStation.getId());
    }

    /**
     * TODO by Kinser
     *  we can group the same workStationId and just refresh once.
     *  maybe one of the available approaches is fetching more then one message once, then group the same workStationId
     */
    @RedisListener(topic = RedisConstants.STATION_LISTEN_STATION_WEBSOCKET, type = Long.class)
    public void onMessage(String topic, Long workStationId) {

        if (workStationId == null) {
            log.error("received work station id is null");
            return;
        }
        StationWebSocketController stationWebSocketController = StationWebSocketController.getInstance(String.valueOf(workStationId));

        if (stationWebSocketController != null) {
            log.info("work station: {} send message to websocket: {}.", workStationId,
                    stationWebSocketController.getSession() == null ? "NULL" : stationWebSocketController.getSession().getId());

            stationWebSocketController.sendMessage(JsonUtils.obj2String(new BaseWebsocketMessage().setType(BaseWebsocketMessage.WebsocketMessageTypeEnum.DATA_CHANGED)));
        } else {
            log.debug("work station: {} does not exist! do not send message: {}", workStationId, "changed");
        }
    }

    @RedisListener(topic = RedisConstants.PRINTER_TOPIC, type = PrintContentDTO.class)
    public void onMessage(String topic, PrintContentDTO printContentDTO) {

        Long workStationId = printContentDTO.getWorkStationId();
        if (workStationId == null) {
            log.error("received work station id is null");
            return;
        }
        StationWebSocketController stationWebSocketController = StationWebSocketController.getInstance(String.valueOf(workStationId));

        if (stationWebSocketController != null) {
            log.info("work station: {} send message to websocket: {} to print", workStationId,
                    stationWebSocketController.getSession() == null ? "NULL" : stationWebSocketController.getSession().getId());

            printContentDTO.setType(BaseWebsocketMessage.WebsocketMessageTypeEnum.PRINT);
            stationWebSocketController.sendMessage(JsonUtils.obj2String(printContentDTO));
        } else {
            log.debug("work station: {} does not exist! do not send message to print", workStationId);
        }
    }
}
