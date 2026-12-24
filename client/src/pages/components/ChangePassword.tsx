import { Alert, Form, Input, Modal } from "antd"
import React, { useState } from "react"
import request from "@/utils/requestInterceptor"
import Message, { MessageType } from "@/pages/wms/station/widgets/message"
import { useTranslation } from "react-i18next"

const PASSWORD_MIN_LENGTH = 8

interface ChangePasswordFormProps {
    isModalOpen: boolean
    onModalCancel: () => void
    /** When true the user must change the password before continuing; closing is disabled. */
    forced?: boolean
    onSuccess?: () => void
}

interface PasswordApiResult {
    code?: string
    msg?: string
    status?: string
    description?: string
}

interface PasswordApiResponse {
    status?: number
    data?: PasswordApiResult
}

interface PasswordFormValues {
    oldPassword: string
    newPassword: string
    confirmNewPassword: string
}

const ChangePasswordForm: React.FC<ChangePasswordFormProps> = ({
    isModalOpen,
    onModalCancel,
    forced = false,
    onSuccess
}) => {
    const { t } = useTranslation()
    const [form] = Form.useForm()
    const [submitting, setSubmitting] = useState(false)
    const [errorMessage, setErrorMessage] = useState("")

    const handleCancel = () => {
        form.resetFields()
        setErrorMessage("")
        onModalCancel()
    }

    const errorTextFor = (result?: PasswordApiResult): string => {
        // USE001007: wrong old password, USE001005 / CM010005: new password too short
        if (result?.status === "USE001007") {
            return t("changePassword.oldIncorrect")
        }
        if (result?.status === "USE001005") {
            return t("changePassword.minLength")
        }
        if (result?.status === "CM010005" && `${result.description || ""}`.includes("8")) {
            return t("changePassword.minLength")
        }
        return t("changePassword.updateFailed")
    }

    const onFinish = async () => {
        let values: PasswordFormValues
        try {
            values = await form.validateFields()
        } catch (errorInfo) {
            // AntD renders field-level messages; nothing else to surface here.
            return
        }

        try {
            setSubmitting(true)
            setErrorMessage("")
            const res = (await request({
                method: "post",
                url: "/user/api/currentUser/password",
                data: values,
                silentError: true
            })) as PasswordApiResponse
            const payload = res?.data
            if (res?.status === 200 && payload?.code === "0") {
                Message({
                    type: MessageType.SUCCESS,
                    content: t("toast.passwordChangeSuccess")
                })
                handleCancel()
                onSuccess?.()
                return
            }
            setErrorMessage(errorTextFor(payload))
        } catch {
            setErrorMessage(t("changePassword.updateFailed"))
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <Modal
            title={t("button.changePassword")}
            open={isModalOpen}
            maskClosable={false}
            closable={!forced}
            keyboard={!forced}
            okText={t("changePassword.submit")}
            cancelText={t("common.cancel")}
            confirmLoading={submitting}
            cancelButtonProps={forced ? { style: { display: "none" } } : undefined}
            onOk={onFinish}
            onCancel={forced ? undefined : handleCancel}
            destroyOnClose={true}
        >
            {forced && (
                <Alert
                    type="info"
                    showIcon
                    message={t("changePassword.forcedReason")}
                    style={{ marginBottom: 16 }}
                />
            )}
            {errorMessage && (
                <Alert
                    type="error"
                    showIcon
                    role="alert"
                    message={errorMessage}
                    style={{ marginBottom: 16 }}
                />
            )}
            <Form
                form={form}
                name="changePassword"
                labelCol={{ span: 8 }}
                wrapperCol={{ span: 16 }}
                onFinish={onFinish}
                onValuesChange={() => {
                    if (errorMessage) setErrorMessage("")
                }}
                autoComplete="off"
            >
                <Form.Item
                    label={t("form.changePassword.oldPassword")}
                    name="oldPassword"
                    rules={[
                        {
                            required: true,
                            message: t("changePassword.oldRequired")
                        }
                    ]}
                    getValueFromEvent={(e) => {
                        return e.target.value.trim()
                    }}
                >
                    <Input.Password autoComplete="current-password" />
                </Form.Item>

                <Form.Item
                    label={t("form.changePassword.newPassword")}
                    name="newPassword"
                    extra={t("changePassword.ruleHint")}
                    rules={[
                        {
                            required: true,
                            message: t("changePassword.newRequired")
                        },
                        {
                            min: PASSWORD_MIN_LENGTH,
                            message: t("changePassword.minLength")
                        }
                    ]}
                    getValueFromEvent={(e) => {
                        return e.target.value.trim()
                    }}
                >
                    <Input.Password autoComplete="new-password" />
                </Form.Item>
                <Form.Item
                    label={t("form.changePassword.confirmPassword")}
                    name="confirmNewPassword"
                    dependencies={["newPassword"]}
                    rules={[
                        {
                            required: true,
                            message: t("changePassword.confirmRequired")
                        },
                        {
                            validator: (rule, value, callback) => {
                                if (
                                    value &&
                                    value !== form.getFieldValue("newPassword")
                                ) {
                                    callback(t("toast.passwordNotMatch"))
                                } else {
                                    callback()
                                }
                            }
                        }
                    ]}
                    getValueFromEvent={(e) => {
                        return e.target.value.trim()
                    }}
                >
                    <Input.Password autoComplete="new-password" />
                </Form.Item>
            </Form>
        </Modal>
    )
}

export default ChangePasswordForm
