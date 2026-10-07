with open('index.html', 'r') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if "const driversExcel1 =" in line:
        # Check if we are in ws5 block or ws11 block
        # We can look a few lines back for `ws5.addRow([])`
        back_lines = "".join(lines[i-15:i])
        if "ws5.addRow" in back_lines:
            # We are in ws5 block, so replace ws11.addRow with ws5.addRow in the next 15 lines
            for j in range(i, i+15):
                if "ws11.addRow" in lines[j]:
                    lines[j] = lines[j].replace("ws11.addRow", "ws5.addRow")
                    print(f"Fixed ws11 to ws5 at line {j+1}")

with open('index.html', 'w') as f:
    f.writelines(lines)
