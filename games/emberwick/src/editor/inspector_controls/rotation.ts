export function edRot(
  initialDegrees: number,
  onChange: (degrees: number) => void,
): HTMLDivElement {
  const control = document.createElement("div");
  control.className = "ed-rot";

  const dial = document.createElement("div");
  dial.className = "ed-dial";
  dial.title = "Drag to turn";
  dial.innerHTML =
    '<span class="n">N</span><span class="e">E</span><span class="s">S</span><span class="w">W</span><i></i>';
  const needle = dial.querySelector<HTMLElement>("i")!;
  // on the map north is up: rot 0 faces south (down), 90 east (right)
  const renderRotation = (degrees: number) => {
    needle.style.transform = `rotate(${-degrees}deg)`;
  };

  const number = document.createElement("input");
  number.type = "number";
  number.min = "0";
  number.max = "359";
  number.step = "15";
  number.value = String(Math.round(initialDegrees));

  const setRotation = (degrees: number) => {
    const normalizedDegrees = ((Math.round(degrees) % 360) + 360) % 360;
    number.value = String(normalizedDegrees);
    renderRotation(normalizedDegrees);
    onChange(normalizedDegrees);
  };
  renderRotation(initialDegrees);

  const setRotationFromPointer = (event: PointerEvent) => {
    const bounds = dial.getBoundingClientRect();
    const offsetX = event.clientX - (bounds.left + bounds.width / 2);
    const offsetY = event.clientY - (bounds.top + bounds.height / 2);
    let degrees = (Math.atan2(offsetX, offsetY) * 180) / Math.PI;
    degrees = (degrees + 360) % 360;
    if (!event.shiftKey) degrees = Math.round(degrees / 15) * 15;
    setRotation(degrees);
  };

  dial.addEventListener("pointerdown", (event) => {
    dial.setPointerCapture(event.pointerId);
    setRotationFromPointer(event);
    dial.onpointermove = setRotationFromPointer;
  });
  dial.addEventListener("pointerup", () => {
    dial.onpointermove = null;
  });
  number.addEventListener("input", () => {
    const degrees = parseFloat(number.value);
    if (!isNaN(degrees)) setRotation(degrees);
  });
  const turnLeft = document.createElement("button");
  turnLeft.className = "btn";
  turnLeft.textContent = "↺";
  turnLeft.title = "Turn left 15° (Shift+R)";
  turnLeft.addEventListener("click", () => setRotation(+number.value - 15));

  const turnRight = document.createElement("button");
  turnRight.className = "btn";
  turnRight.textContent = "↻";
  turnRight.title = "Turn right 15° (R)";
  turnRight.addEventListener("click", () => setRotation(+number.value + 15));

  control.append(dial, turnLeft, number, turnRight);
  return control;
}
