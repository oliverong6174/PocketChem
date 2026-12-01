/** Sends a real molecule to Properties through the existing transfer, which asks before replacing a drawing. */
import { useState } from "react";
import { useNavigation } from "../../navigation/NavigationContext";
import { exportMolecule, putMoleculeTransfer } from "../../utils/moleculeTransfer";

export function PropertiesButton({ smiles, label, children = "Open this molecule in Properties", testId = "library-open-properties" }: { smiles: string; label: string; children?: React.ReactNode; testId?: string }) {
  const navigation = useNavigation();
  const [problem, setProblem] = useState("");

  async function open() {
    const exported = await exportMolecule({ smiles, label });
    if (!exported) { setProblem("This structure could not be read."); return; }
    putMoleculeTransfer("analysis", null, exported);
    navigation.openDestination({ subject: "organic", toolId: "analysis" });
  }

  return (
    <>
      <button className="secondary-button" data-testid={testId} onClick={() => void open()} type="button">{children}</button>
      {problem ? <p role="alert">{problem}</p> : null}
    </>
  );
}
