import React, {useRef, useState} from "react";
import "./Chatbot.css";
import {SendOutlined} from "@ant-design/icons";
import assistant from "@/icon/ai-assistant.png";
import user from "@/icon/ai-user.png";
import {Button, Input} from "antd";
import request from "@/utils/requestInterceptor";
import {toast} from "amis";
import {useTranslation} from "react-i18next";
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import rehypeSanitize from 'rehype-sanitize';

interface ChatMessage {
    id: number;
    text: string;
    sender: "user" | "ai";
}

const Chatbot = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const messageIdRef = useRef(0);
    const {t} = useTranslation();

    const nextMessageId = () => ++messageIdRef.current;

    const handleSend = async (messageText: string) => {
        if (messageText.trim() === "") return;

        const newMessage: ChatMessage = {id: nextMessageId(), text: messageText, sender: "user"};
        setMessages((prevMessages) => [...prevMessages, newMessage]);
        setInput("");
        setLoading(true);

        try {
            const response: any = await request({
                method: "get",
                url: `/ai/ai/chat?message=${encodeURIComponent(messageText)}`
            });

            if (response.data != null && response.status === 200) {
                const aiMessage: ChatMessage = {id: nextMessageId(), text: response.data, sender: "ai"};
                setMessages((prevMessages) => [...prevMessages, aiMessage]);
            } else {
                toast["error"]("chat error", "Message");
            }
        } catch (error) {
            console.error("Error fetching AI response", error);
        } finally {
            setLoading(false);
        }
    };

    const handleTopicClick = (topic: string) => {
        setInput(topic);
        handleSend(topic); // Automatically send the topic as a message
    };

    const handleInputChange = (e: any) => {
        setInput(e.target.value);
    };

    const topics = t('ai.chat.topics', {returnObjects: true}) as string[];

    return (
        <>
            <div className="chatbox">
                {/* Welcome message */}
                <div className="message-container welcome-message">
                    <img src={assistant} alt="avatar" className="avatar"/>
                    <div className="message" style={{whiteSpace: 'pre-wrap'}}>
                        <div>{t('ai.chat.welcome')}</div>
                        <p>{t('ai.chat.intro')}</p>

                        <div>{t('ai.chat.whatICanDo')}</div>
                        <ul>
                            {topics.map((topic: string) => (
                                <li
                                    key={topic}
                                    className="clickable-topic"
                                    onClick={() => handleTopicClick(topic)}
                                >
                                    {topic}
                                </li>
                            ))}
                        </ul>

                        <div>{t('ai.chat.quickStart')}</div>
                        <p>{t('ai.chat.quickStartContent')}</p>

                        <div>{t('ai.chat.enhanceExperience')}</div>
                        <p>{t('ai.chat.enhanceContent')}</p>

                        <p>{t('ai.chat.closing')}</p>
                    </div>
                </div>

                {/* Messages */}
                {messages.map((message) => (
                    <div key={message.id} className={`message-container ${message.sender}`}>
                        <img
                            src={message.sender === "user" ? user : assistant}
                            alt={`${message.sender} avatar`}
                            className="avatar"
                        />
                        <ReactMarkdown
                            className={message.sender === "user" ? `message ${message.sender}` : "markdown-container"}
                            remarkPlugins={[remarkBreaks]}
                            rehypePlugins={[rehypeSanitize]}
                        >
                            {message.text.replace(/\\n/g, "\n")}
                        </ReactMarkdown>
                    </div>
                ))}
                {loading && (
                    <div className="message-container ai">
                        <img
                            src={assistant}
                            alt="AI avatar"
                            className="avatar"
                        />
                        <div className="message ai">...</div>
                    </div>
                )}
            </div>
            <div className="input-container">
                <Input
                    value={input}
                    onChange={handleInputChange}
                    onPressEnter={(e: any) => handleSend(e.target.value)}
                    placeholder="Type your message..."
                    size="large"
                />
                <Button
                    icon={<SendOutlined/>}
                    size="large"
                    type="primary"
                    onClick={() => handleSend(input)}
                    style={{width: 80, marginLeft: 10}}
                ></Button>
            </div>
        </>
    );
};

export default Chatbot;
