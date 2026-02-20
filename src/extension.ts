import * as vscode from 'vscode';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { basename, join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeFile } from 'node:fs/promises';

const execFileAsync = promisify(execFile);
const output = vscode.window.createOutputChannel('CloudFerro Kubeflow');

function readConfig<T>(key: string): T {
  return vscode.workspace.getConfiguration('cloudferroKubeflow').get<T>(key) as T;
}

async function runKubectl(args: string[]): Promise<string> {
  const kubectlPath = readConfig<string>('kubectlPath') || 'kubectl';
  output.appendLine(`$ ${kubectlPath} ${args.join(' ')}`);
  const { stdout, stderr } = await execFileAsync(kubectlPath, args, { maxBuffer: 10 * 1024 * 1024 });

  if (stderr?.trim()) {
    output.appendLine(stderr.trim());
  }

  const trimmed = stdout?.trim() ?? '';
  if (trimmed) {
    output.appendLine(trimmed);
  }
  return trimmed;
}

async function setNamespace(): Promise<void> {
  const current = readConfig<string>('namespace') ?? 'default';
  const namespace = await vscode.window.showInputBox({
    title: 'CloudFerro Kubeflow Namespace',
    prompt: 'Namespace used for ConfigMaps and PyTorchJobs',
    value: current,
    ignoreFocusOut: true
  });

  if (!namespace) {
    return;
  }

  await vscode.workspace.getConfiguration('cloudferroKubeflow').update('namespace', namespace, vscode.ConfigurationTarget.Workspace);
  vscode.window.showInformationMessage(`CloudFerro Kubeflow namespace set to: ${namespace}`);
}

async function createConfigMapFromActiveFile(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'python') {
    vscode.window.showErrorMessage('Open a Python file first.');
    return;
  }

  await editor.document.save();

  const namespace = readConfig<string>('namespace') ?? 'default';
  const scriptPath = editor.document.uri.fsPath;
  const defaultName = basename(scriptPath, '.py').replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase();

  const configMapName = await vscode.window.showInputBox({
    title: 'ConfigMap Name',
    prompt: 'Name for kubectl create configmap',
    value: defaultName,
    ignoreFocusOut: true
  });

  if (!configMapName) {
    return;
  }

  try {
    const rendered = await runKubectl([
      'create',
      'configmap',
      configMapName,
      `--from-file=${scriptPath}`,
      '-n',
      namespace,
      '--dry-run=client',
      '-o',
      'yaml'
    ]);
    const tempManifestPath = join(tmpdir(), `${configMapName}-configmap.yaml`);
    await writeFile(tempManifestPath, rendered, 'utf-8');
    await runKubectl(['apply', '-f', tempManifestPath, '-n', namespace]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    vscode.window.showErrorMessage(`Failed to create ConfigMap: ${message}`);
    return;
  }

  vscode.window.showInformationMessage(`ConfigMap ${configMapName} prepared in namespace ${namespace}.`);
}

function buildManifest(opts: {
  namespace: string;
  jobName: string;
  configMapName: string;
  scriptName: string;
}): string {
  const image = readConfig<string>('defaultImage');
  const systemPackages = (readConfig<string[]>('systemPackages') ?? []).join(' ');
  const pythonPackages = (readConfig<string[]>('pythonPackages') ?? []).join(' ');
  const gpuCount = readConfig<number>('gpuCount') ?? 1;

  return `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: pip-cache-pvc
  namespace: ${opts.namespace}
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 10Gi
---
apiVersion: kubeflow.org/v1
kind: PyTorchJob
metadata:
  name: ${opts.jobName}
  namespace: ${opts.namespace}
spec:
  pytorchReplicaSpecs:
    Master:
      replicas: 1
      restartPolicy: OnFailure
      template:
        spec:
          containers:
            - name: pytorch
              image: ${image}
              env:
                - name: PYTHONPATH
                  value: /mnt/libs
              command:
                - /bin/bash
                - -c
                - |
                  set -e
                  export DEBIAN_FRONTEND=noninteractive
                  export TZ=Etc/UTC
                  apt-get update && apt-get install -y ${systemPackages}
                  pip config set global.cache-dir /mnt/libs
                  pip install ${pythonPackages}
                  python /var/script/${opts.scriptName}
              resources:
                limits:
                  nvidia.com/gpu: ${gpuCount}
                  memory: 16Gi
                  cpu: "2"
              volumeMounts:
                - name: script-volume
                  mountPath: /var/script
                - name: pip-libs-volume
                  mountPath: /mnt/libs
                - name: dshm-volume
                  mountPath: /dev/shm
          volumes:
            - name: script-volume
              configMap:
                name: ${opts.configMapName}
            - name: pip-libs-volume
              persistentVolumeClaim:
                claimName: pip-cache-pvc
            - name: dshm-volume
              emptyDir:
                medium: Memory
`;
}

async function generatePyTorchJobManifest(): Promise<void> {
  const namespace = readConfig<string>('namespace') ?? 'default';
  const defaultJob = 'verify-geopandas-terratorch';

  const jobName = await vscode.window.showInputBox({ title: 'PyTorchJob Name', value: defaultJob, ignoreFocusOut: true });
  if (!jobName) {
    return;
  }

  const configMapName = await vscode.window.showInputBox({ title: 'ConfigMap Name', value: 'terra-test', ignoreFocusOut: true });
  if (!configMapName) {
    return;
  }

  const scriptName = await vscode.window.showInputBox({ title: 'Script filename in ConfigMap', value: 'terra-test.py', ignoreFocusOut: true });
  if (!scriptName) {
    return;
  }

  const manifest = buildManifest({ namespace, jobName, configMapName, scriptName });
  const doc = await vscode.workspace.openTextDocument({ language: 'yaml', content: manifest });
  await vscode.window.showTextDocument(doc, { preview: false });
}

async function applyManifest(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'yaml') {
    vscode.window.showErrorMessage('Open a YAML manifest file first.');
    return;
  }

  await editor.document.save();
  const namespace = readConfig<string>('namespace') ?? 'default';

  try {
    await runKubectl(['apply', '-f', editor.document.uri.fsPath, '-n', namespace]);
    vscode.window.showInformationMessage('Manifest applied successfully.');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    vscode.window.showErrorMessage(`kubectl apply failed: ${message}`);
  }
}

async function describePyTorchJob(): Promise<void> {
  const namespace = readConfig<string>('namespace') ?? 'default';
  const jobName = await vscode.window.showInputBox({
    title: 'Describe PyTorchJob',
    prompt: 'PyTorchJob metadata.name',
    ignoreFocusOut: true
  });

  if (!jobName) {
    return;
  }

  try {
    const details = await runKubectl(['describe', 'pytorchjob', jobName, '-n', namespace]);
    const doc = await vscode.workspace.openTextDocument({ language: 'text', content: details });
    await vscode.window.showTextDocument(doc, { preview: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    vscode.window.showErrorMessage(`kubectl describe failed: ${message}`);
  }
}

export function activate(context: vscode.ExtensionContext): void {
  output.appendLine('CloudFerro Kubeflow Tools activated.');
  context.subscriptions.push(output);
  context.subscriptions.push(vscode.commands.registerCommand('cloudferroKubeflow.setNamespace', setNamespace));
  context.subscriptions.push(vscode.commands.registerCommand('cloudferroKubeflow.createConfigMapFromActiveFile', createConfigMapFromActiveFile));
  context.subscriptions.push(vscode.commands.registerCommand('cloudferroKubeflow.generatePyTorchJobManifest', generatePyTorchJobManifest));
  context.subscriptions.push(vscode.commands.registerCommand('cloudferroKubeflow.applyManifest', applyManifest));
  context.subscriptions.push(vscode.commands.registerCommand('cloudferroKubeflow.describePyTorchJob', describePyTorchJob));
}

export function deactivate(): void {
  output.dispose();
}
