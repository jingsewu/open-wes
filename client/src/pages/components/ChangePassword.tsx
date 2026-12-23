import { Form, Input, Modal } from "antd"
import React from "react"
import request from "@/utils/requestInterceptor"
import Message, { MessageType } from "@/pages/wms/station/widgets/message"
import { useTranslation } from "react-i18next"

interface ChangePasswordFormProps {
    isModalOpen: boolean
    onModalCancel: () => void
    /** When true the user must change the password before continuing; closing is disabled. */
    forced?: boolean
    onSuccess?: () => void
}

const ChangePasswordForm: React.FC<ChangePasswordFormProps> = ({
    isModalOpen,
    onModalCancel,
    forced = false,
    onSuccess
}) => {
    const { t } = useTranslation()
    const [form] = Form.useForm()
    const onFinish = async () => {
        try {
            const values = await form.validateFields()

            request({
                method: "post",
                url: "/user/api/currentUser/password",
                data: values
            })
                .then((res: any) => {
                    Message({
                        type: MessageType.SUCCESS,
                        content: res.data.msg
                    })
                    handleCancel()
                    onSuccess?.()
                })
                .catch((error) => {
                    console.log("error", error)
                })
        } catch (errorInfo) {
            console.log("Failed:", errorInfo)
        }
    }

    const handleCancel = () => {
        form.resetFields()
        onModalCancel()
    }

    return (
        <Modal
            title={t("button.changePassword")}
            open={isModalOpen}
            maskClosable={false}
            closable={!forced}
            keyboard={!forced}
            cancelButtonProps={forced ? { style: { display: "none" } } : undefined}
            onOk={onFinish}
            onCancel={forced ? undefined : handleCancel}
            destroyOnClose={true}
        >
            <Form
                form={form}
                name="basic"
                labelCol={{ span: 8 }}
                wrapperCol={{ span: 16 }}
                onFinish={onFinish}
                autoComplete="off"
            >
                <Form.Item
                    label={t("form.changePassword.oldPassword")}
                    name="oldPassword"
                    rules={[
                        {
                            required: true,
                            message: "Please input your old password!"
                        },
                        { type: "string", min: 8 }
                    ]}
                    getValueFromEvent={(e) => {
                        return e.target.value.trim()
                    }}
                >
                    <Input.Password />
                </Form.Item>

                <Form.Item
                    label={t("form.changePassword.newPassword")}
                    name="newPassword"
                    rules={[
                        {
                            required: true,
                            message: "Please input your new password!"
                        },
                        { type: "string", min: 8 }
                    ]}
                    getValueFromEvent={(e) => {
                        return e.target.value.trim()
                    }}
                >
                    <Input.Password />
                </Form.Item>
                <Form.Item
                    label={t("form.changePassword.confirmPassword")}
                    name="confirmNewPassword"
                    rules={[
                        {
                            required: true,
                            message: "Please confirm your password!"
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
                    <Input.Password />
                </Form.Item>
            </Form>
        </Modal>
    )
}

export default ChangePasswordForm
