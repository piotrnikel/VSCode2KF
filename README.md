# CloudFerro Kubeflow Tools (VS Code extension)

To rozszerzenie pomaga uruchamiać workloady Python (np. test `terratorch` + `geopandas`) jako `PyTorchJob` w Kubeflow na klastrze CloudFerro.

## Co robi

Dodaje komendy VS Code:

1. **CloudFerro Kubeflow: Set Namespace**
   - Ustawia namespace, w którym tworzysz ConfigMap/PyTorchJob.
2. **CloudFerro Kubeflow: Create ConfigMap from Active Python File**
   - Bierze aktualnie otwarty plik `.py`, robi z niego ConfigMap i aplikuje do klastra.
3. **CloudFerro Kubeflow: Generate PyTorchJob YAML**
   - Generuje gotowy manifest PVC + PyTorchJob (z miejscem na pakiety systemowe/python i obraz).
4. **CloudFerro Kubeflow: Apply YAML Manifest**
   - Wykonuje `kubectl apply -f` na aktywnym pliku YAML.
5. **CloudFerro Kubeflow: Describe PyTorchJob**
   - Odpala `kubectl describe pytorchjob ...` i otwiera wynik w edytorze.

## Wymagania

- zainstalowane `kubectl`
- poprawny `kubeconfig` (dostęp do klastra z Kubeflow)
- CRD `PyTorchJob` (`kubeflow.org/v1`) dostępne w klastrze
- Node.js 18+ i npm (do builda rozszerzenia)
- VS Code

## Jak to uruchomić w VS Code (krok po kroku)

### 1) Otwórz projekt rozszerzenia

```bash
git clone <twoje-repo>
cd Claude
code .
```

### 2) Zainstaluj zależności i zbuduj rozszerzenie

W terminalu VS Code:

```bash
npm install
npm run compile
```

### 3) Uruchom rozszerzenie w trybie developerskim

- Naciśnij **F5** w VS Code.
- Otworzy się drugie okno: **Extension Development Host**.
- W tym oknie rozszerzenie jest aktywne.

### 4) Ustaw namespace i kubeconfig

W oknie **Extension Development Host**:

1. Otwórz Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`).
2. Uruchom: **CloudFerro Kubeflow: Set Namespace**.
3. Upewnij się, że `kubectl` działa lokalnie:

```bash
kubectl config current-context
kubectl get ns
```

### 5) Użycie rozszerzenia dla `terra-test.py`

1. Otwórz `terra-test.py`.
2. Uruchom: **CloudFerro Kubeflow: Create ConfigMap from Active Python File**.
3. Uruchom: **CloudFerro Kubeflow: Generate PyTorchJob YAML** i zapisz plik, np. `job.yaml`.
4. Uruchom: **CloudFerro Kubeflow: Apply YAML Manifest**.
5. Uruchom: **CloudFerro Kubeflow: Describe PyTorchJob** i podaj nazwę joba.

### 6) Gdzie sprawdzać logi poleceń

- VS Code → **View → Output**
- Wybierz kanał: **CloudFerro Kubeflow**

Tam zobaczysz wykonywane komendy `kubectl` i ich output.

## Konfiguracja rozszerzenia

W `Settings`:

- `cloudferroKubeflow.namespace` – namespace (domyślnie `default`)
- `cloudferroKubeflow.kubectlPath` – ścieżka do `kubectl`
- `cloudferroKubeflow.defaultImage` – obraz kontenera do joba
- `cloudferroKubeflow.systemPackages` – lista pakietów `apt-get`
- `cloudferroKubeflow.pythonPackages` – lista pakietów `pip`
- `cloudferroKubeflow.gpuCount` – limit GPU w jobie

## Development

```bash
npm install
npm run compile
```

Tryb watch (wygodne podczas zmian):

```bash
npm run watch
```
