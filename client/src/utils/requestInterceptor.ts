import axios, {AxiosRequestConfig} from "axios"
import {makeTranslator, toast} from "amis"
import {attachmentAdpator} from "amis-core"
import {ApiObject} from "amis-core/lib/types"
import store from "@/stores"

export interface RequestConfig extends AxiosRequestConfig {
    /** When true, suppress the global business-error toast so the caller can surface its own message */
    silentError?: boolean
}

/**
 * 全局请求拦截，方便对错误进行统一处理
 * @param config
 */
export default function request(config: RequestConfig) {
    let instance = axios.create()

    config.url = "/gw" + config.url
    config.headers = config.headers || {}
    config.headers["Authorization"] = <string>localStorage.getItem("ws_token")

    const currentUrl = window.location.href
    const domain = new URL(currentUrl).hostname
    // Split the domain by dots and get the first part (before the first dot)
    config.headers["X-TenantID"] = domain.split(".")[0]

    config.headers["X-WarehouseID"] =
        <string>localStorage.getItem("warehouseCode") || ""
    config.headers["locale"] = store.locale

    let stationId = <string>localStorage.getItem("stationId")
    if (!config.headers["StationCode"] && stationId) {
        config.headers["StationCode"] = stationId
    }

    const __ = makeTranslator("zh-CN")
    return new Promise((resolve, reject) => {
        function handleDownload(contentDisposition: any, res: any) {
            try {
                const filename = contentDisposition.split('filename=')[1];
                const downloadUrl = window.URL.createObjectURL(new Blob([res.data]));
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.setAttribute('download', filename);
                document.body.appendChild(link);
                link.click();

                setTimeout(() => {
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(downloadUrl);
                }, 100);

                resolve({
                    status: 200,
                    msg: "Download completed"
                });
            } catch (error) {
                console.error('Download failed:', error);
                resolve({
                    data: {},
                    status: 200,
                    msg: "Download completed"
                });
            }
        }

        let onSuccess = async (res: any) => {

            const contentDisposition = res.headers['content-disposition'];
            const responseType = config.responseType
            if (responseType === 'blob' && contentDisposition) {
                handleDownload(contentDisposition, res);
                return; // Don't return here, let the Promise resolution handle it
            }

            if (res.data === null) {
                reject(res)
            } else if (res.data === "") {
                console.warn("response body is empty, url: ", config.url)
                // 为空时，需要给 amis 传一个空的 data 对象，避免提示系统错误
                resolve({
                    ...res,
                    data: {}
                })
            } else if (!res.data.status || res?.data?.status === "SAT010001") {
                resolve(res)
            } else {
                if (!config.silentError) {
                    toast.error(res.data.description, {title: res.data.msg})
                }
                resolve(res)
            }
        }

        const isActiveSessionFailure = (): boolean => {
            // A lingering request from an older session (e.g. a background tab or an
            // in-flight call from before a re-login) must not clear the active session.
            const requestToken =
                typeof config.headers?.Authorization === "string"
                    ? config.headers.Authorization
                    : ""
            const activeToken = localStorage.getItem("ws_token")
            return !!requestToken && !!activeToken && requestToken === activeToken
        }

        const endSession = (notice: "expired" | "mustChangePassword", redirectUrl?: string) => {
            localStorage.setItem("Authorization", "")
            localStorage.removeItem("ws_token")
            try {
                sessionStorage.setItem("owes.sessionNotice", notice)
            } catch {
                // sessionStorage unavailable (private mode/quota) — redirect still works.
            }
            window.location.href = redirectUrl || "/login"
        }

        let onFail = (res: any) => {
            console.error("request failed, url: ", config.url)
            let response = res.response
            if (response?.status == 401) {
                // 未登陆
                console.warn("redirect url: ", response.data?.redirectUrl)
                if (isActiveSessionFailure()) {
                    endSession("expired", response.data?.redirectUrl)
                } else {
                    console.warn("ignoring 401 that does not belong to the active session, url: ", config.url)
                    reject(res)
                }
            } else if (response?.status == 403 && response.headers?.["x-must-change-password"] === "true") {
                // The account still uses a temporary password; sign in again to reach the forced change dialog.
                if (isActiveSessionFailure()) {
                    endSession("mustChangePassword")
                } else {
                    reject(res)
                }
            } else if (res.status == 402) {
                // 无权限
                console.warn("not permission, url: ", config.url)
                toast.error("您无访问权限，请申请！", "消息")
                reject(res)
            } else if (axios.isCancel(res)) {
                console.info("request canceled, url: ", config.url)
            } else {
                toast.error(response?.data?.description ?? "Request failed", {
                    title: response?.data?.msg ?? "Error"
                })
                reject(res)
            }
        }
        return instance.request(config).then(onSuccess, onFail).catch(onFail)
    })
}
