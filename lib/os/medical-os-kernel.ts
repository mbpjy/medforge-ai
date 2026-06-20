import type { MedicalReasoningResult } from "@/lib/medical/medical-reasoning-engine";
import { medicalReasoningEngine } from "@/lib/medical/medical-reasoning-engine";
import { semanticProcess, type EnhancedSemanticContext } from "@/lib/semantic/semantic-engine";
import { assessEmergency, type EmergencyAssessment } from "@/lib/os/emergency-engine";
import { buildHospitalWorkflow, type HospitalWorkflow } from "@/lib/os/hospital-workflow";
import { modeBehaviorPrompt, switchMedicalMode, type MedicalOSMode, type ModeSwitchResult } from "@/lib/os/mode-switcher";
import { createVirtualPatient, type VirtualPatient } from "@/lib/os/patient-simulation";

export interface MedicalOSSubsystemState {
  semanticEngine: "ready";
  medicalReasoningEngine: "ready";
  clinicalSimulationEngine: "ready";
  examEngine: "available";
  trainingEngine: "available";
  trustEngine: "pending_rag_evidence";
  ragOrchestrator: "active";
}

export interface MedicalOSContext {
  userId: string;
  input: string;
  mode: MedicalOSMode;
  modeSwitch: ModeSwitchResult;
  behaviorPrompt: string;
  semanticContext: EnhancedSemanticContext;
  medicalReasoning: MedicalReasoningResult;
  patientSimulation: VirtualPatient;
  hospitalWorkflow: HospitalWorkflow;
  emergency: EmergencyAssessment;
  subsystemState: MedicalOSSubsystemState;
  orchestrationTrace: string[];
}

export function runMedicalOSKernel(input: {
  userId: string;
  userInput: string;
  modeSwitch?: ModeSwitchResult;
}): MedicalOSContext {
  const modeSwitch = input.modeSwitch ?? switchMedicalMode(input.userInput);
  const semanticContext = semanticProcess({ text: input.userInput, source: "rag" });
  const medicalReasoning = medicalReasoningEngine.reason(input.userInput);
  const emergency = assessEmergency(input.userInput);
  const mode = emergency.requiresImmediateCare ? "emergency" : modeSwitch.mode;
  const patientSimulation = createVirtualPatient({
    userInput: input.userInput,
    mode,
    reasoning: medicalReasoning
  });
  const hospitalWorkflow = buildHospitalWorkflow({
    mode,
    patient: patientSimulation,
    emergency
  });

  return {
    userId: input.userId,
    input: input.userInput,
    mode,
    modeSwitch: {
      ...modeSwitch,
      mode
    },
    behaviorPrompt: modeBehaviorPrompt(mode),
    semanticContext,
    medicalReasoning,
    patientSimulation,
    hospitalWorkflow,
    emergency,
    subsystemState: {
      semanticEngine: "ready",
      medicalReasoningEngine: "ready",
      clinicalSimulationEngine: "ready",
      examEngine: "available",
      trainingEngine: "available",
      trustEngine: "pending_rag_evidence",
      ragOrchestrator: "active"
    },
    orchestrationTrace: [
      "User Input",
      "Mode Switcher",
      "Medical OS Kernel",
      "Semantic Engine",
      "Medical Reasoning Engine",
      mode === "clinical" || mode === "emergency" ? "Clinical Simulation Engine" : "Clinical Simulation Engine standby",
      "RAG Orchestrator",
      "Evidence Engine",
      "Trust Engine",
      "Decision Engine",
      "DeepSeek Final Response"
    ]
  };
}
