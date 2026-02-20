# CloudFerro Kubeflow Tools (VS Code extension)

This extension helps you run Python workloads (for example `terratorch` + `geopandas` verification scripts) as Kubeflow `PyTorchJob` resources on CloudFerro clusters.

## What it does

It adds the following VS Code commands:

1. **CloudFerro Kubeflow: Set Namespace**
   - Sets the namespace used for ConfigMap and PyTorchJob operations.
2. **CloudFerro Kubeflow: Create ConfigMap from Active Python File**
   - Takes the currently opened `.py` file, generates a ConfigMap, and applies it to the cluster.
3. **CloudFerro Kubeflow: Generate PyTorchJob YAML**
   - Generates a ready-to-use PVC + PyTorchJob manifest with configurable image/system/python dependencies.
4. **CloudFerro Kubeflow: Apply YAML Manifest**
   - Runs `kubectl apply -f` for the currently opened YAML file.
5. **CloudFerro Kubeflow: Describe PyTorchJob**
   - Runs `kubectl describe pytorchjob ...` and opens the result in the editor.

## Requirements

- `kubectl` installed
- valid `kubeconfig` with access to your Kubeflow cluster
- `PyTorchJob` CRD (`kubeflow.org/v1`) available in the cluster
- Node.js 18+ and npm (to build the extension)
- VS Code

## How to run it in VS Code (step by step)

### 1) Open the extension project

```bash
git clone <your-repo>
cd Claude
code .
```

### 2) Install dependencies and compile

In the VS Code terminal:

```bash
npm install
npm run compile
```

### 3) Launch extension development host

- Press **F5** in VS Code.
- A second window opens: **Extension Development Host**.
- The extension is active in that second window.

### 4) Set namespace and verify kube access

Inside **Extension Development Host**:

1. Open Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`).
2. Run: **CloudFerro Kubeflow: Set Namespace**.
3. Verify your local `kubectl` setup:

```bash
kubectl config current-context
kubectl get ns
```

### 5) Example flow for `terra-test.py`

1. Open `terra-test.py`.
2. Run: **CloudFerro Kubeflow: Create ConfigMap from Active Python File**.
3. Run: **CloudFerro Kubeflow: Generate PyTorchJob YAML** and save it, for example as `job.yaml`.
4. Run: **CloudFerro Kubeflow: Apply YAML Manifest**.
5. Run: **CloudFerro Kubeflow: Describe PyTorchJob** and provide the job name.

### 6) Where to view extension logs

- VS Code → **View → Output**
- Select output channel: **CloudFerro Kubeflow**

You will see executed `kubectl` commands and command output there.

## Extension settings

In VS Code Settings:

- `cloudferroKubeflow.namespace` – namespace (default: `default`)
- `cloudferroKubeflow.kubectlPath` – path to `kubectl`
- `cloudferroKubeflow.defaultImage` – container image used for generated jobs
- `cloudferroKubeflow.systemPackages` – list of `apt-get` packages
- `cloudferroKubeflow.pythonPackages` – list of `pip` packages
- `cloudferroKubeflow.gpuCount` – GPU limit in generated jobs

## Development

```bash
npm install
npm run compile
```

Watch mode (helpful during active development):

```bash
npm run watch
```
