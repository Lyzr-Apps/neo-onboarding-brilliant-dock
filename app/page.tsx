'use client'

import { useState, useEffect, useRef } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import type { NormalizedAgentResponse } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  ArrowLeft,
  Send,
  Upload,
  Camera,
  CheckCircle,
  Shield,
  Zap,
  Clock,
  FileText,
  User,
  MapPin,
  CreditCard,
  Loader2,
  Check,
  X,
  Download,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Agent ID from PRD
const AGENT_ID = '697ce01c066158e77fde4b1e'

// TypeScript interfaces from actual_test_response
interface ValidationResult {
  is_valid: boolean
  errors: string[]
  field_errors: Record<string, string>
}

interface DataCollected {
  has_personal_info: boolean
  has_address: boolean
  has_kyc_document: boolean
  has_selfie: boolean
}

interface OnboardingResult {
  message: string
  step: 'greeting' | 'personal_info' | 'address' | 'kyc_upload' | 'selfie' | 'complete'
  validation: ValidationResult
  next_action: string
  progress: number
  data_collected: DataCollected
}

interface ChatMessage {
  id: string
  role: 'agent' | 'user'
  content: string
  timestamp: Date
}

type Screen = 'welcome' | 'chat' | 'complete'

// Welcome Screen Component
function WelcomeScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="min-h-screen bg-[#1a1f36] flex flex-col items-center justify-center p-8">
      <div className="max-w-4xl w-full text-center space-y-12">
        {/* Logo and Hero */}
        <div className="space-y-6">
          <div className="flex items-center justify-center">
            <div className="bg-[#00d4aa] rounded-2xl p-6">
              <CreditCard className="w-16 h-16 text-[#1a1f36]" />
            </div>
          </div>
          <h1 className="text-5xl md:text-6xl font-bold text-white">
            Welcome to Neo Bank
          </h1>
          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            Open your account in minutes. Simple, secure, and designed for the modern world.
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16">
          <div className="flex flex-col items-center space-y-4 p-6 rounded-xl bg-white/5 backdrop-blur-sm">
            <div className="bg-[#00d4aa]/10 rounded-full p-4">
              <FileText className="w-8 h-8 text-[#00d4aa]" />
            </div>
            <h3 className="text-lg font-semibold text-white">No Paperwork</h3>
            <p className="text-gray-400 text-sm text-center">
              Fully digital onboarding process with no physical documents required
            </p>
          </div>

          <div className="flex flex-col items-center space-y-4 p-6 rounded-xl bg-white/5 backdrop-blur-sm">
            <div className="bg-[#00d4aa]/10 rounded-full p-4">
              <Zap className="w-8 h-8 text-[#00d4aa]" />
            </div>
            <h3 className="text-lg font-semibold text-white">Instant Activation</h3>
            <p className="text-gray-400 text-sm text-center">
              Get your account approved and activated within minutes
            </p>
          </div>

          <div className="flex flex-col items-center space-y-4 p-6 rounded-xl bg-white/5 backdrop-blur-sm">
            <div className="bg-[#00d4aa]/10 rounded-full p-4">
              <Clock className="w-8 h-8 text-[#00d4aa]" />
            </div>
            <h3 className="text-lg font-semibold text-white">24/7 Support</h3>
            <p className="text-gray-400 text-sm text-center">
              Round-the-clock assistance whenever you need help
            </p>
          </div>
        </div>

        {/* CTA Button */}
        <div className="mt-12">
          <Button
            onClick={onStart}
            className="bg-[#00d4aa] hover:bg-[#00d4aa]/90 text-[#1a1f36] font-semibold text-lg px-12 py-6 rounded-xl h-auto"
          >
            Start Onboarding
          </Button>
        </div>

        {/* Footer Links */}
        <div className="mt-16 flex items-center justify-center space-x-6 text-sm text-gray-400">
          <a href="#" className="hover:text-[#00d4aa] transition-colors">
            Privacy Policy
          </a>
          <span className="text-gray-600">•</span>
          <a href="#" className="hover:text-[#00d4aa] transition-colors">
            Terms of Service
          </a>
          <span className="text-gray-600">•</span>
          <a href="#" className="hover:text-[#00d4aa] transition-colors">
            Security
          </a>
        </div>
      </div>
    </div>
  )
}

// Chat Interface Component
function ChatInterface({
  onBack,
  onComplete,
}: {
  onBack: () => void
  onComplete: () => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionId] = useState(() => `session-${Date.now()}`)
  const [userId] = useState(() => `user-${Date.now()}`)
  const [currentStep, setCurrentStep] = useState<OnboardingResult['step']>('greeting')
  const [progress, setProgress] = useState(0)
  const [dataCollected, setDataCollected] = useState<DataCollected>({
    has_personal_info: false,
    has_address: false,
    has_kyc_document: false,
    has_selfie: false,
  })
  const [uploadingFile, setUploadingFile] = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)

  // Initialize chat with greeting
  useEffect(() => {
    initializeChat()
  }, [])

  // Scroll to bottom when messages change
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
    }
  }, [messages])

  const initializeChat = async () => {
    setLoading(true)
    try {
      const result = await callAIAgent('Hello', AGENT_ID, { user_id: userId, session_id: sessionId })

      if (result.success && result.response.status === 'success') {
        const agentResult = result.response.result as OnboardingResult

        setMessages([
          {
            id: `msg-${Date.now()}`,
            role: 'agent',
            content: agentResult.message,
            timestamp: new Date(),
          },
        ])

        setCurrentStep(agentResult.step)
        setProgress(agentResult.progress)
        setDataCollected(agentResult.data_collected)
      }
    } catch (error) {
      console.error('Failed to initialize chat:', error)
    } finally {
      setLoading(false)
    }
  }

  const sendMessage = async (messageText?: string) => {
    const textToSend = messageText || input.trim()
    if (!textToSend || loading) return

    // Add user message
    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}-user`,
      role: 'user',
      content: textToSend,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setLoading(true)
    setValidationErrors([])

    try {
      const result = await callAIAgent(textToSend, AGENT_ID, {
        user_id: userId,
        session_id: sessionId,
      })

      if (result.success && result.response.status === 'success') {
        const agentResult = result.response.result as OnboardingResult

        // Add agent response
        const agentMessage: ChatMessage = {
          id: `msg-${Date.now()}-agent`,
          role: 'agent',
          content: agentResult.message,
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, agentMessage])

        // Update state
        setCurrentStep(agentResult.step)
        setProgress(agentResult.progress)
        setDataCollected(agentResult.data_collected)

        // Handle validation errors
        if (!agentResult.validation.is_valid) {
          setValidationErrors(agentResult.validation.errors)
        }

        // Check if onboarding is complete
        if (agentResult.step === 'complete') {
          setTimeout(() => {
            onComplete()
          }, 1500)
        }
      } else {
        // Add error message
        const errorMessage: ChatMessage = {
          id: `msg-${Date.now()}-error`,
          role: 'agent',
          content: 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, errorMessage])
      }
    } catch (error) {
      console.error('Failed to send message:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingFile(true)
    try {
      const uploadResult = await uploadFiles(file)

      if (uploadResult.success && uploadResult.asset_ids.length > 0) {
        // Send message with uploaded asset
        const assetId = uploadResult.asset_ids[0]
        const uploadMessage = `I've uploaded my ID document: ${file.name}`

        const userMessage: ChatMessage = {
          id: `msg-${Date.now()}-user`,
          role: 'user',
          content: uploadMessage,
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, userMessage])
        setLoading(true)

        const result = await callAIAgent(
          `User uploaded KYC document: ${file.name}`,
          AGENT_ID,
          {
            user_id: userId,
            session_id: sessionId,
            assets: [assetId],
          }
        )

        if (result.success && result.response.status === 'success') {
          const agentResult = result.response.result as OnboardingResult

          const agentMessage: ChatMessage = {
            id: `msg-${Date.now()}-agent`,
            role: 'agent',
            content: agentResult.message,
            timestamp: new Date(),
          }
          setMessages((prev) => [...prev, agentMessage])

          setCurrentStep(agentResult.step)
          setProgress(agentResult.progress)
          setDataCollected(agentResult.data_collected)
        }
      }
    } catch (error) {
      console.error('Upload failed:', error)
    } finally {
      setUploadingFile(false)
      setLoading(false)
    }
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      setCameraStream(stream)
      setShowCamera(true)
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
    } catch (error) {
      console.error('Camera access denied:', error)
      alert('Camera access is required for selfie verification. Please enable camera permissions.')
    }
  }

  const capturePhoto = async () => {
    if (!videoRef.current || !cameraStream) return

    const canvas = document.createElement('canvas')
    canvas.width = videoRef.current.videoWidth
    canvas.height = videoRef.current.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.drawImage(videoRef.current, 0, 0)

    // Convert to blob
    canvas.toBlob(async (blob) => {
      if (!blob) return

      const file = new File([blob], 'selfie.jpg', { type: 'image/jpeg' })

      setUploadingFile(true)
      try {
        const uploadResult = await uploadFiles(file)

        if (uploadResult.success && uploadResult.asset_ids.length > 0) {
          const assetId = uploadResult.asset_ids[0]

          const userMessage: ChatMessage = {
            id: `msg-${Date.now()}-user`,
            role: 'user',
            content: "I've taken my selfie for verification",
            timestamp: new Date(),
          }
          setMessages((prev) => [...prev, userMessage])
          setLoading(true)

          const result = await callAIAgent('User uploaded selfie for verification', AGENT_ID, {
            user_id: userId,
            session_id: sessionId,
            assets: [assetId],
          })

          if (result.success && result.response.status === 'success') {
            const agentResult = result.response.result as OnboardingResult

            const agentMessage: ChatMessage = {
              id: `msg-${Date.now()}-agent`,
              role: 'agent',
              content: agentResult.message,
              timestamp: new Date(),
            }
            setMessages((prev) => [...prev, agentMessage])

            setCurrentStep(agentResult.step)
            setProgress(agentResult.progress)
            setDataCollected(agentResult.data_collected)

            // Stop camera
            stopCamera()
          }
        }
      } catch (error) {
        console.error('Selfie upload failed:', error)
      } finally {
        setUploadingFile(false)
        setLoading(false)
      }
    }, 'image/jpeg')
  }

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop())
      setCameraStream(null)
    }
    setShowCamera(false)
  }

  const getStepIcon = (step: OnboardingResult['step']) => {
    switch (step) {
      case 'greeting':
        return User
      case 'personal_info':
        return User
      case 'address':
        return MapPin
      case 'kyc_upload':
        return FileText
      case 'selfie':
        return Camera
      case 'complete':
        return CheckCircle
      default:
        return User
    }
  }

  const StepIcon = getStepIcon(currentStep)

  const quickReplies = currentStep === 'greeting'
    ? ['Continue', 'Get Started', 'Tell me more']
    : currentStep === 'personal_info'
    ? []
    : currentStep === 'address'
    ? []
    : []

  return (
    <div className="min-h-screen bg-[#1a1f36] flex flex-col">
      {/* Header */}
      <div className="bg-[#1a1f36] border-b border-white/10 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={onBack}
              className="text-gray-400 hover:text-white hover:bg-white/10"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center space-x-3">
              <div className="bg-[#00d4aa] rounded-lg p-2">
                <StepIcon className="w-5 h-5 text-[#1a1f36]" />
              </div>
              <div>
                <h2 className="text-white font-semibold">Account Setup</h2>
                <p className="text-sm text-gray-400">Step by step onboarding</p>
              </div>
            </div>
          </div>

          <Badge variant="outline" className="border-[#00d4aa] text-[#00d4aa]">
            {progress}% Complete
          </Badge>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-[#1a1f36] px-6 pb-4">
        <div className="max-w-4xl mx-auto">
          <Progress value={progress} className="h-2" />
        </div>
      </div>

      {/* Data Collection Checklist */}
      <div className="bg-[#1a1f36] px-6 pb-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-wrap gap-3">
            <Badge
              variant="outline"
              className={cn(
                'border-white/20 text-gray-300',
                dataCollected.has_personal_info && 'border-[#00d4aa] text-[#00d4aa] bg-[#00d4aa]/10'
              )}
            >
              {dataCollected.has_personal_info ? (
                <Check className="w-3 h-3 mr-1" />
              ) : (
                <User className="w-3 h-3 mr-1" />
              )}
              Personal Info
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                'border-white/20 text-gray-300',
                dataCollected.has_address && 'border-[#00d4aa] text-[#00d4aa] bg-[#00d4aa]/10'
              )}
            >
              {dataCollected.has_address ? (
                <Check className="w-3 h-3 mr-1" />
              ) : (
                <MapPin className="w-3 h-3 mr-1" />
              )}
              Address
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                'border-white/20 text-gray-300',
                dataCollected.has_kyc_document && 'border-[#00d4aa] text-[#00d4aa] bg-[#00d4aa]/10'
              )}
            >
              {dataCollected.has_kyc_document ? (
                <Check className="w-3 h-3 mr-1" />
              ) : (
                <FileText className="w-3 h-3 mr-1" />
              )}
              ID Document
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                'border-white/20 text-gray-300',
                dataCollected.has_selfie && 'border-[#00d4aa] text-[#00d4aa] bg-[#00d4aa]/10'
              )}
            >
              {dataCollected.has_selfie ? (
                <Check className="w-3 h-3 mr-1" />
              ) : (
                <Camera className="w-3 h-3 mr-1" />
              )}
              Selfie
            </Badge>
          </div>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 px-6 py-4 overflow-hidden">
        <div className="max-w-4xl mx-auto h-full">
          <ScrollArea className="h-full pr-4">
            <div ref={scrollAreaRef} className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    'flex',
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[80%] rounded-2xl px-6 py-4',
                      message.role === 'user'
                        ? 'bg-[#00d4aa] text-[#1a1f36]'
                        : 'bg-white/10 text-white backdrop-blur-sm'
                    )}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    <p
                      className={cn(
                        'text-xs mt-2',
                        message.role === 'user' ? 'text-[#1a1f36]/60' : 'text-gray-400'
                      )}
                    >
                      {message.timestamp.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              ))}

              {/* Typing Indicator */}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-6 py-4">
                    <div className="flex space-x-2">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                      <div
                        className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                        style={{ animationDelay: '0.2s' }}
                      />
                      <div
                        className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                        style={{ animationDelay: '0.4s' }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Validation Errors */}
              {validationErrors.length > 0 && (
                <div className="flex justify-start">
                  <div className="bg-red-500/10 border border-red-500/20 rounded-2xl px-6 py-4 max-w-[80%]">
                    <div className="flex items-start space-x-2">
                      <X className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-red-400 font-semibold mb-2">
                          Please correct the following:
                        </p>
                        <ul className="space-y-1">
                          {validationErrors.map((error, idx) => (
                            <li key={idx} className="text-red-300 text-sm">
                              • {error}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* Quick Replies */}
      {quickReplies.length > 0 && !loading && (
        <div className="px-6 py-2">
          <div className="max-w-4xl mx-auto flex flex-wrap gap-2">
            {quickReplies.map((reply) => (
              <Button
                key={reply}
                variant="outline"
                size="sm"
                onClick={() => sendMessage(reply)}
                className="border-white/20 text-gray-300 hover:bg-[#00d4aa] hover:text-[#1a1f36] hover:border-[#00d4aa]"
              >
                {reply}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Action Cards */}
      {currentStep === 'kyc_upload' && !dataCollected.has_kyc_document && (
        <div className="px-6 py-4">
          <div className="max-w-4xl mx-auto">
            <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white flex items-center space-x-2">
                  <Upload className="w-5 h-5 text-[#00d4aa]" />
                  <span>Upload ID Document</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-300 text-sm mb-4">
                  Please upload a government-issued ID (passport, driver's license, or national ID card)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingFile}
                  className="bg-[#00d4aa] hover:bg-[#00d4aa]/90 text-[#1a1f36] w-full"
                >
                  {uploadingFile ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" />
                      Choose File
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {currentStep === 'selfie' && !dataCollected.has_selfie && (
        <div className="px-6 py-4">
          <div className="max-w-4xl mx-auto">
            <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white flex items-center space-x-2">
                  <Camera className="w-5 h-5 text-[#00d4aa]" />
                  <span>Selfie Verification</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!showCamera ? (
                  <>
                    <p className="text-gray-300 text-sm mb-4">
                      Take a selfie to verify your identity. Make sure your face is clearly visible.
                    </p>
                    <Button
                      onClick={startCamera}
                      disabled={uploadingFile}
                      className="bg-[#00d4aa] hover:bg-[#00d4aa]/90 text-[#1a1f36] w-full"
                    >
                      <Camera className="w-4 h-4 mr-2" />
                      Open Camera
                    </Button>
                  </>
                ) : (
                  <div className="space-y-4">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      className="w-full rounded-lg bg-black"
                    />
                    <div className="flex space-x-2">
                      <Button
                        onClick={capturePhoto}
                        disabled={uploadingFile}
                        className="bg-[#00d4aa] hover:bg-[#00d4aa]/90 text-[#1a1f36] flex-1"
                      >
                        {uploadingFile ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Processing...
                          </>
                        ) : (
                          <>
                            <Camera className="w-4 h-4 mr-2" />
                            Capture Photo
                          </>
                        )}
                      </Button>
                      <Button
                        onClick={stopCamera}
                        variant="outline"
                        className="border-white/20 text-gray-300 hover:bg-white/10"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Input Section */}
      <div className="bg-[#1a1f36] border-t border-white/10 px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex space-x-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  sendMessage()
                }
              }}
              placeholder="Type your message..."
              disabled={loading}
              className="flex-1 bg-white/10 border-white/20 text-white placeholder:text-gray-500 focus-visible:ring-[#00d4aa]"
            />
            <Button
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              className="bg-[#00d4aa] hover:bg-[#00d4aa]/90 text-[#1a1f36]"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Completion Screen Component
function CompletionScreen({ onBackToChat }: { onBackToChat: () => void }) {
  const accountNumber = `ACC${Math.random().toString().slice(2, 12)}`

  return (
    <div className="min-h-screen bg-[#1a1f36] flex flex-col items-center justify-center p-8">
      <div className="max-w-2xl w-full text-center space-y-8">
        {/* Success Animation */}
        <div className="flex justify-center">
          <div className="relative">
            <div className="absolute inset-0 bg-[#00d4aa] rounded-full blur-2xl opacity-20 animate-pulse" />
            <div className="relative bg-[#00d4aa] rounded-full p-8">
              <CheckCircle className="w-20 h-20 text-[#1a1f36]" />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="text-4xl md:text-5xl font-bold text-white">
            Welcome to Neo Bank!
          </h1>
          <p className="text-xl text-gray-300">
            Your account has been successfully created and is ready to use.
          </p>
        </div>

        {/* Account Card */}
        <Card className="bg-gradient-to-br from-[#00d4aa] to-[#00a889] border-0 text-[#1a1f36] overflow-hidden">
          <CardContent className="p-8">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="text-left">
                  <p className="text-sm opacity-80 mb-1">Account Number</p>
                  <p className="text-2xl font-bold font-mono">{accountNumber}</p>
                </div>
                <div className="bg-[#1a1f36] rounded-lg p-3">
                  <CreditCard className="w-8 h-8 text-[#00d4aa]" />
                </div>
              </div>

              <Separator className="bg-[#1a1f36]/20" />

              <div className="grid grid-cols-2 gap-4 text-left">
                <div>
                  <p className="text-sm opacity-80 mb-1">Account Type</p>
                  <p className="font-semibold">Savings Account</p>
                </div>
                <div>
                  <p className="text-sm opacity-80 mb-1">Status</p>
                  <div className="flex items-center space-x-1">
                    <div className="w-2 h-2 bg-[#1a1f36] rounded-full" />
                    <p className="font-semibold">Active</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Next Steps */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold text-white">What's Next?</h3>

          <div className="grid gap-4">
            <Card className="bg-white/5 border-white/10 backdrop-blur-sm hover:bg-white/10 transition-colors cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-[#00d4aa] rounded-lg p-3 flex-shrink-0">
                    <Download className="w-6 h-6 text-[#1a1f36]" />
                  </div>
                  <div className="text-left flex-1">
                    <h4 className="text-white font-semibold mb-1">Download Mobile App</h4>
                    <p className="text-gray-400 text-sm">
                      Get the Neo Bank app to manage your account on the go
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/5 border-white/10 backdrop-blur-sm hover:bg-white/10 transition-colors cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-[#00d4aa] rounded-lg p-3 flex-shrink-0">
                    <CreditCard className="w-6 h-6 text-[#1a1f36]" />
                  </div>
                  <div className="text-left flex-1">
                    <h4 className="text-white font-semibold mb-1">Order Debit Card</h4>
                    <p className="text-gray-400 text-sm">
                      Get your physical debit card delivered to your address
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/5 border-white/10 backdrop-blur-sm hover:bg-white/10 transition-colors cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-[#00d4aa] rounded-lg p-3 flex-shrink-0">
                    <Shield className="w-6 h-6 text-[#1a1f36]" />
                  </div>
                  <div className="text-left flex-1">
                    <h4 className="text-white font-semibold mb-1">Set Up Security</h4>
                    <p className="text-gray-400 text-sm">
                      Enable two-factor authentication for enhanced security
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Support CTA */}
        <div className="pt-8">
          <Button
            onClick={onBackToChat}
            variant="outline"
            className="border-[#00d4aa] text-[#00d4aa] hover:bg-[#00d4aa] hover:text-[#1a1f36]"
          >
            Need Help? Chat with Support
          </Button>
        </div>
      </div>
    </div>
  )
}

// Main App Component
export default function Home() {
  const [screen, setScreen] = useState<Screen>('welcome')

  return (
    <>
      {screen === 'welcome' && <WelcomeScreen onStart={() => setScreen('chat')} />}
      {screen === 'chat' && (
        <ChatInterface
          onBack={() => setScreen('welcome')}
          onComplete={() => setScreen('complete')}
        />
      )}
      {screen === 'complete' && <CompletionScreen onBackToChat={() => setScreen('chat')} />}
    </>
  )
}
