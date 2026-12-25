"""The words on the site. Each project page is a dict in PAGES, in reading order; build.py turns them into HTML.

Text can hold HTML. Small helpers for figures, tables and interactive panels are passed in as `b`.
"""

CODE = 'https://github.com/KartikeSharan/engineering-projects/tree/main/'

REPORTS = [  # file, title, course, year, pages, what it covers, project page
    (
        'electronic-devices',
        'Electronic Devices 3 laboratory report',
        'Electronic Devices 3, Glasgow',
        'November 2026',
        9,
        'A p-n junction, a MOS capacitor and a 0.1 µm MOSFET simulated in Sentaurus TCAD and checked against the lecture equations.',
        'semiconductor-devices',
    ),
    (
        'channel-simulation',
        'Communication channel simulation',
        'Communication Systems 3, Glasgow',
        'December 2026',
        3,
        'A 64-QAM radio link in Python, checked against theory, then placed in Glasgow and protected with Reed-Solomon codes.',
        'radio-link',
    ),
    (
        'eye-diagrams',
        'Analysis of eye diagrams',
        'Communication Systems 3, Glasgow',
        'November 2026',
        3,
        'Jitter, noise and bandwidth measured on a scope for two-level and four-level signals, and compared with Shannon’s limit.',
        'signal-processing',
    ),
    (
        'spectrum-analysis',
        'Spectrum analysis of waveforms',
        'Communication Systems 3, Glasgow',
        'November 2026',
        3,
        'Sine, square, AM and FM signals on an oscilloscope’s FFT, matched to within 0.2 dB by a Python model.',
        'signal-processing',
    ),
    (
        'simulating-communication-systems',
        'Simulation of communication systems',
        'Communication Systems 3, Glasgow',
        'October 2026',
        5,
        'Sampling, AM and a discrete Fourier transform written from its definition in Python.',
        'signal-processing',
    ),
    (
        'rover-control-part-2',
        'Turning control for a rover, part 2',
        'Simulation of Engineering Systems 3, Glasgow',
        '2026',
        5,
        'Retuning the controller, adding an integral term and letting the speed change during the turn.',
        'rover-control',
    ),
    (
        'rover-control-part-1',
        'Turning control for a rover, part 1',
        'Simulation of Engineering Systems 3, Glasgow',
        '2026',
        6,
        'Deriving the state-space model, simulating it in MATLAB and validating it against Simulink.',
        'rover-control',
    ),
    (
        'analogue-circuits',
        'Fundamentals of analogue circuits',
        'Fundamentals of Analogue Circuits, UESTC',
        'May 2026',
        25,
        'Six labs: differential, multistage and feedback amplifiers in LTspice, then transistor, MOSFET and op-amp stages on the bench.',
        'amplifiers',
    ),
    (
        'cpu-design',
        'CPU design lab report',
        'Digital Logic Design, UESTC',
        'April 2026',
        11,
        'The RISC16 processor as I submitted it. My later review found mistakes in it, which are listed on the project page.',
        'risc16-cpu',
    ),
    (
        'decoder-design',
        '3-to-8 decoder design',
        'Digital Logic Design, UESTC',
        'March 2026',
        4,
        'A first Verilog design: the decoder, its testbench and the simulation.',
        None,
    ),
    (
        'ring-counter',
        'Simple ring counter',
        'Digital Electronics 2, Glasgow',
        'December 2025',
        8,
        'An 8-bit ring counter built in Quartus, simulated, then run on a MAX 10 FPGA board.',
        'ring-counter',
    ),
    (
        'quine-mccluskey',
        'Quine-McCluskey minimisation',
        'Introductory Programming 2, Glasgow',
        '2025',
        2,
        'How my Python program simplifies Boolean functions, and where its greedy choice falls short.',
        'logic-minimiser',
    ),
]

MUTATIONS = [
    ('ADD computes OR', 0, 1),
    ('ADD computes XOR', 0, 1),
    ('SUB swaps its operands', 1, 1),
    ('AND computes OR', 0, 1),
    ('OR computes XOR', 0, 1),
    ('Shift left goes right', 0, 1),
    ('Shift right goes left', 0, 1),
    ('MOV passes A instead of B', 1, 1),
]


def pages(b):
    fig, figs, layers, svg, lab, table, sec, prose, side, note, pdf = (
        b.fig,
        b.figs,
        b.layers,
        b.svg,
        b.lab,
        b.table,
        b.sec,
        b.prose,
        b.side,
        b.note,
        b.pdf,
    )
    P = []
    add = lambda slug, title, lead, art, facts, body, links=(), desc=None, **k: P.append(
        dict(slug=slug, title=title, lead=lead, art=art, facts=facts, body=body, links=list(links), desc=desc or lead, **k)
    )

    # ------------------------------------------------------------------ boards
    add(
        'flight-controller',
        'Drone flight controller',
        'The layout of a six-layer flight controller for an early-stage drone start-up, built around a 169-ball processor.',
        'fc',
        [
            ('My part', 'PCB layout: BGA fan-out, vias and stack-up'),
            ('Where', 'Atreides Industries, voluntary'),
            ('When', 'June to November 2025'),
            ('Board', 'Six layers, 59.6 × 66.6 mm'),
            ('Main parts', 'STM32H743 (0.5 mm pitch BGA), BMI323, BMM350, BME280, USB-C'),
            ('Tools', 'KiCad'),
        ],
        sec(
            'The board',
            side(
                prose(
                    '<p>This board reads the drone’s motion sensors and runs its flight software. These pictures come from my KiCad file, so every track, pad and via is the real one.</p><p>The processor’s 169 balls sit 0.5 mm apart, too close for ordinary holes between them. I escaped the signals with 154 blind vias, which run from the top layer down to one of the inner layers.</p><p>Two of the inner layers carry power and ground, and the other two carry the signals.</p>'
                ),
                fig(
                    'fc-exploded',
                    'The flight controller pulled apart: its parts, then six copper layers joined by vias',
                    'The board pulled apart, with its parts at the top and the copper layers below.',
                ),
            ),
        )
        + sec(
            'The six copper layers',
            layers(
                ('fc-layer-top', 'Top', 'Pads and the short links between parts.'),
                ('fc-layer-in1', 'Inner 1', 'Mostly the 3.3 V supply.'),
                ('fc-layer-in2', 'Inner 2', 'A solid ground plane.'),
                ('fc-layer-in3', 'Inner 3', 'SPI, UART and debug signals to the header.'),
                ('fc-layer-in4', 'Inner 4', 'Reset, clock and USB.'),
                ('fc-layer-bottom', 'Bottom', 'Only the pads of the parts with legs.'),
            ),
        )
        + sec(
            'What I did',
            prose(
                '''<p>I owned the PCB layout. The circuit came from the company’s schematic engineer, and I worked alongside them to turn it into a board that could be made.</p>
<ul><li>Fanned out the BGA, and chose the vias and the six-layer stack-up.</li><li>Checked every footprint against the manufacturer’s drawing.</li><li>Ran the electrical and design rule checks (ERC and DRC) and resolved every violation.</li><li>Compared parts on performance, size and cost where the choice was mine.</li><li>Kept the interfaces compatible with what the mechanical and electronics engineers were building around the board.</li><li>Dealt with suppliers, and delivered the manufacturing files: Gerbers, drill files, bill of materials and pick-and-place data.</li></ul>'''
            ),
        )
        + sec(
            'Saving a batch of speed controllers',
            prose(
                '<p>A batch of electronic speed controllers had burnt tracks and excess solder. I worked out that the damage came from earlier rework, not from failure in service, so the units could be saved. I desoldered the damaged areas, cleaned them with isopropyl alcohol, bridged the burnt tracks with wire links and checked continuity before returning them to spares.</p>'
            ),
        )
        + sec(
            'What I took from it',
            prose(
                '<p>Joining a start-up this early showed me how a small company works. Everyone pitches in and takes on far more than their job title. Working directly with the CEO and seeing what he does day to day was the most valuable part.</p>'
            ),
        ),
        [('Design files on GitHub', CODE + 'drone-flight-controller')],
        tag='Industry, 2025',
        tile='Six layers, a 169-ball processor and 154 blind vias, laid out for a drone start-up.',
    )

    add(
        'drone-kit',
        'Educational drone kit',
        'A drone that school pupils and first-year students can build and program themselves. I proposed it for the society’s outreach and designed the electronics.',
        'kit',
        [
            ('My part', 'Proposed the kit and designed its electronics'),
            ('Where', 'Glasgow University Drones, as Head of Electronics'),
            ('When', '2025 to now'),
            ('Board', 'Two layers, 70.6 × 70.6 mm, revisions A and B'),
            ('Main parts', 'ESP32-C3 module, ICM-42670-P, two DRV8833, TPS63001, BQ24074'),
            ('Status', 'First boards made. Moving to a through-hole version'),
        ],
        sec(
            'The board',
            side(
                prose(
                    '<p>One ESP32-C3 module runs everything: it reads the motion sensor and drives four small motors.</p><p>The board has two copper layers. Nearly every track is on the top one, which leaves the bottom as an almost unbroken ground plane.</p>'
                ),
                fig(
                    'dk-exploded',
                    'The drone kit board pulled apart: its parts, then the top and bottom copper',
                    'The kit’s board pulled apart, drawn from its KiCad file.',
                ),
            ),
            layers(
                ('dk-layer-top', 'Top', 'Nearly every track, with ground filling the gaps.'),
                ('dk-layer-bottom', 'Bottom', 'Ground, crossed by only a few short links.'),
            ),
        )
        + sec(
            'Design decisions',
            prose(
                '''<ul><li><strong>No soldering for pupils.</strong> The battery and motors plug in with JST connectors, and one USB-C socket handles power and programming.</li><li><strong>A steady 3.3 V rail.</strong> A TPS63001 buck-boost converter holds 3.3 V as the LiPo battery runs down. A BQ24074 charges the battery and picks the supply, so the electronics run from USB when it’s plugged in and from the battery when it isn’t.</li><li><strong>Four motors from two chips.</strong> Two DRV8833 dual H-bridges drive them.</li><li><strong>Sensors that fit the pins.</strong> I ruled out sensors whose interfaces the microcontroller’s free pins couldn’t support, and showed the team the evidence.</li><li><strong>Safe for a classroom.</strong> Low-voltage rechargeable batteries and propeller guards, with the principles of the BS EN 71 toy-safety standard considered.</li><li><strong>Fits the frame.</strong> I agreed the board’s size and the position of its parts with the mechanical team designing the chassis.</li></ul>'''
            ),
            fig(
                'devkit-schematic',
                'Full schematic of the drone kit board',
                'The kit’s schematic, revision A. Select it to open the full-size image.',
                link='devkit-schematic',
            ),
        )
        + sec(
            'Running the project',
            prose(
                '<p>The team compared parts against fixed criteria: compatibility, protocol, reliability, function, footprint and cost. I put together a budget of about £500 with a contingency, which was approved, and compared quotes from several PCB manufacturers. Once the design passed its checks I released the Gerbers and handed ordering to the team.</p><p>As Head of Electronics I lead three to five engineers, approve every schematic and layout before it’s released, and run KiCad workshops for members.</p>'
            ),
        )
        + sec(
            'Where it is now',
            prose(
                '<p>The first surface-mount boards were made but not populated, and the society keeps them as a teaching example. The kit is moving to through-hole parts, which we can get for free from the lab, and it’s now for our own first and second-year students as well as schools. It’s the society’s own project, and the University isn’t involved.</p>'
            ),
        ),
        [('Design files on GitHub', CODE + 'gud-drone-devkit')],
        tag='Society, 2025 to now',
        tile='An ESP32-C3 drone that pupils assemble and program. I proposed it and designed its electronics.',
    )

    # ------------------------------------------------------------------ processor
    add(
        'risc16-cpu',
        'RISC16 processor',
        'A 16-bit processor in Verilog from my semester in Chengdu, then a review that found seven problems and a revised version that fixes them.',
        'cpu',
        [
            ('Course', 'Digital Logic Design, UESTC, 2026'),
            ('Instructions', '16 bits: opcode, two registers, 8-bit immediate'),
            ('Tools', 'Verilog, Vivado, FPGA board'),
            ('Review', 'November 2026, with help from an AI assistant'),
            ('Result', 'The new testbench catches 8 of 8 injected bugs. The original caught 2'),
        ],
        sec(
            'The design',
            side(
                prose(
                    '<p>The processor has four 16-bit registers and a datapath made of a register file, an operand multiplexer, a seven-operation ALU and a program counter. A control unit steps each instruction through Fetch, Decode, Execute and Write back, and a handshake from the ALU holds Execute until the result is ready.</p><p>The course supplied the module framework and, from Lab 4 on, a completed control unit. My parts of the submitted design were the ALU’s operations, the AND and OR branches of the control unit, the system testbench, an 11-instruction test program and the report. I simulated it in Vivado and ran its modules on an FPGA board.</p>'
                ),
                fig(
                    'cpu-rtl-datapath',
                    'Vivado schematic of the processor datapath',
                    'The datapath as Vivado elaborated it, from the submitted version.',
                ),
            ),
            prose(
                '<p>The drawing at the top of this page is the submitted design placed and routed for a small Lattice iCE40 FPGA with open-source tools. It takes 413 look-up tables and 157 flip-flops.</p>'
            ),
        )
        + sec(
            'Reviewing it after the course',
            prose(
                '''<p>In November 2026, with help from an AI assistant, I rebuilt the submitted design from my report, simulated it again and went through it line by line. It reproduced my report’s results exactly, and it also had problems.</p>
<ul><li>The test program couldn’t catch ALU bugs. Most operands were zero, AND never ran and results were checked by eye.</li><li>Three instructions in the course’s own instruction set had no decode case, so the control unit got stuck in Decode.</li><li>No instruction selected the two shift operations, so only five of the ALU’s seven could be used.</li><li>My report misread ADD. Opcode 0010 adds an immediate by design, and the program added zero.</li><li>The testbench released reset exactly on a rising clock edge, a race that can skip the first instruction.</li><li>Synthesis inferred three latches: one in the control unit and two in the register file.</li><li>My report said the test program exercised every opcode, but AND and the shifts never ran.</li></ul>'''
            ),
        )
        + sec(
            'The revised version',
            prose(
                '''<ul><li>Every documented instruction is decoded, and there are new shift-left and shift-right instructions. An unknown opcode does nothing instead of hanging the processor.</li><li>There are no latches. Every control output has a default, and the register file’s read ports are a plain multiplexer.</li><li>A self-checking testbench runs the program against a reference model and checks the fetched instruction and all four registers after every step. It fails if any opcode never runs or the control unit hangs.</li><li>GitHub Actions runs the testbench on every push.</li></ul>'''
            ),
            table(
                'Bugs put into the ALU on purpose, one at a time, and whether each test noticed.',
                ['Injected bug', 'Original test', 'New testbench'],
                [[n, 'Caught' if x else 'Missed', 'Caught' if y else 'Missed'] for n, x, y in MUTATIONS],
            ),
            svg(
                'cpu-wave.svg',
                'The revised processor running its test program. F, D, E and W are the Fetch, Decode, Execute and Write back states.',
                scroll=True,
            ),
        ),
        [('Code and review on GitHub', CODE + 'risc16-cpu'), pdf('cpu-design')],
        tag='Verilog',
        tile='A 16-bit CPU in Verilog, then a review that found seven problems and fixed them.',
    )

    # ------------------------------------------------------------------ the two coursework features
    add(
        'semiconductor-devices',
        'Simulating semiconductor devices',
        'A p-n junction, a MOS capacitor and a 0.1 µm MOSFET, simulated in Synopsys Sentaurus and checked against the lecture equations.',
        'devices',
        [
            ('Course', 'Electronic Devices 3, Glasgow, 2026'),
            ('Tools', 'Sentaurus Workbench, Structure Editor, Device and Visual'),
            ('Report', 'Nine pages'),
            ('Main finding', 'The long-channel equation overestimates a 0.1 µm MOSFET’s current by almost half'),
        ],
        sec(
            'A p-n junction',
            prose(
                '<p>The question behind all three labs was how well the equations from the lectures predict a full simulation. For a junction they do well. With the right constants, the built-in potential is within 1% of Sentaurus and most of the depletion widths are within 3%.</p>'
            ),
            figs(
                fig(
                    'dev-pn-bands',
                    'Band diagram of the symmetric junction at zero bias, with a flat Fermi level',
                    'The bands at zero bias. The Fermi level is flat, and the step is the built-in potential.',
                ),
                fig(
                    'dev-pn-fwd',
                    'Band diagram of the same junction at 0.6 volts forward bias, with a smaller step and split quasi-Fermi levels',
                    'At +0.6 V the step shrinks, and the electron and hole levels split by 0.6 eV.',
                ),
            ),
            table(
                'Calculated with the lab notes’ constants, and simulated.',
                ['', 'Calculated', 'Sentaurus'],
                [
                    ['Symmetric, 10<sup>17</sup> cm<sup>−3</sup> on both sides'],
                    ['Built-in potential', '0.716 V', '0.823 V'],
                    ['Width at 0 V', '136.7 nm', '138.4 nm'],
                    ['Width at +0.6 V', '54.9 nm', '62.9 nm'],
                    ['Width at −1 V', '211.6 nm', '210.2 nm'],
                    ['Asymmetric, N<sub>A</sub> = 10<sup>18</sup> cm<sup>−3</sup>'],
                    ['Built-in potential', '0.775 V', '0.846 V'],
                    ['Width at 0 V', '105.5 nm', '104.8 nm'],
                ],
            ),
            side(
                prose(
                    '<p>My potentials first came out about 0.1 V too low. The lab notes give an intrinsic carrier density of 10<sup>11</sup> cm<sup>−3</sup>, but the simulator uses 1.08 × 10<sup>10</sup>. With the simulator’s value, the symmetric diode’s potential comes out at 0.831 V, almost on top of the simulated 0.823 V.</p><p>The width is worst in forward bias. The depletion approximation assumes that carriers vanish abruptly at the edges of the region, and that matters most when the whole region is thin.</p><p>With recombination switched off, the diode’s current rose tenfold every 59.7 mV, an ideality factor of 1.00. In the real diode I subtracted that ideal current and found the recombination current rising with a factor of about 1.9, close to the limit of 2 in the lectures.</p>'
                ),
                fig(
                    'dev-pn-iv',
                    'Current against voltage for the real diode on a log scale',
                    'The real diode, with recombination switched on everywhere. The dip is where the current changes sign.',
                ),
            ),
        )
        + sec(
            'A MOS capacitor',
            prose(
                '<p>A positive gate voltage first pushes holes away from the surface, then pulls in electrons. The threshold is the voltage at which that layer of electrons forms.</p>'
            ),
            fig(
                'dev-mos-bands',
                'Band diagram of the real MOS structure at threshold, with a tall oxide barrier and bands bent down at the surface',
                'The real structure at its calculated threshold of 0.20 V. The tall barrier is the oxide, and the bands bend down towards it.',
                mid=True,
            ),
            side(
                prose(
                    '<p>The “ideal” structure in the lab turned out not to be ideal. The gate already held charge at zero volts, so the surface was depleted before I applied anything. It behaved as if its flat-band voltage were about −0.83 V, and its real threshold was about 0.44 V instead of the 1.08 V the project displayed.</p><p>I then designed two ways to raise the real structure’s threshold by 0.3 V: a thicker oxide (4.33 nm) and heavier doping (3 × 10<sup>18</sup> cm<sup>−3</sup>). In the simulator they raised it by 0.32 and 0.36 V.</p>'
                ),
                fig(
                    'dev-mos-charge',
                    'Gate charge against gate voltage for the ideal MOS structure',
                    'Gate charge in the “ideal” structure. It isn’t zero at zero volts, which gave the problem away.',
                ),
            ),
        )
        + sec(
            'A 0.1 µm MOSFET',
            prose(
                '<p>This is where the simple equations break down. The long-channel equation predicts 1.52 mA/µm when the transistor is fully on. Sentaurus gave 1.04 mA/µm, 31% less.</p>'
            ),
            figs(
                fig(
                    'dev-mosfet-idvg',
                    'Drain current against gate voltage on a log scale',
                    'Drain current against gate voltage, at a drain voltage of 0.05 V.',
                ),
                fig(
                    'dev-mosfet-idvd',
                    'Drain current against drain voltage',
                    'Drain current against drain voltage, with the gate at 1.5 V. It levels off at 1.04 mA/µm.',
                ),
            ),
            table(
                'My five Sentaurus runs. On and off currents are per micrometre of width.',
                ['Run', 'Threshold', 'On current', 'Off current'],
                [
                    ['Baseline: 1.5 × 10<sup>18</sup>, 1.2 nm', '0.272 V', '1.04 mA', '2.7 nA'],
                    ['Lighter doping: 10<sup>18</sup>', '0.179 V', '1.19 mA', '37 nA'],
                    ['Heavier doping: 2 × 10<sup>19</sup>', '0.733 V', '0.24 mA', 'below 1 pA'],
                    ['Thinner oxide: 1.1 nm', '0.268 V', '1.08 mA', '3.6 nA'],
                    ['Thicker oxide: 3.0 nm', '0.423 V', '0.45 mA', '0.036 nA'],
                ],
            ),
            side(
                prose(
                    '<p>The channel is so short that the field along it is more than ten times the value at which electrons stop speeding up. They reach their top speed, and the current stops growing with the square of the gate voltage.</p><p>Doping and oxide thickness both trade speed against leakage. Lighter doping gave the most current, but the transistor leaked 14 times more when it was meant to be off.</p>'
                ),
                fig(
                    'dev-mosfet',
                    'Two-dimensional doping profile of the MOSFET, with gate, spacers, source and drain',
                    'The simulated MOSFET, on its side: the gate and spacers are on the left, and the substrate runs to the right.',
                ),
            ),
        )
        + sec(
            'What went wrong along the way',
            prose(
                '<p>I saved two band diagrams under each other’s names in the first session and had to export them again. Later, saving the MOSFET project with new parameters overwrote my earlier runs. I’d now make a new node for every experiment. What I liked most was changing a bias and watching the bands respond.</p>'
            ),
        ),
        [pdf('electronic-devices'), ('First simulation files on GitHub', CODE + 'tcad-pn-junction')],
        tag='Devices',
        tile='A diode, a MOS capacitor and a 0.1 µm MOSFET in Sentaurus, checked against the lecture equations.',
        wide=True,
    )

    add(
        'radio-link',
        'A 64-QAM radio link',
        'A simulation that sends a text message over a noisy radio channel and turns it back into text. Try it with a message of your own.',
        'qam',
        [
            ('Course', 'Communication Systems 3, Glasgow, 2026'),
            ('Tools', 'Python, NumPy, SciPy, Matplotlib'),
            ('Link', '64-QAM at 10,000 symbols a second: 60 kbit/s in 13.5 kHz'),
            ('Report', 'Three pages'),
        ],
        sec(
            'Try the link',
            lab('link', '<p>This panel needs JavaScript. The results are in the report.</p>'),
            prose(
                '<p>This is a JavaScript version of my Python notebook, working one sample per symbol. It gives the same error rates as the notebook, which modelled the real 100 kHz carrier at 640,000 samples a second.</p>'
            ),
        )
        + sec(
            'How it works',
            side(
                prose(
                    '<p>The text becomes bits, which are scrambled, split into groups of six and mapped onto 64 points. Each point sets the size of two carriers a quarter of a cycle apart, so one symbol carries six bits. The points are Gray coded, so neighbours differ by a single bit, and the most likely mistake costs only one.</p><p>The brief allowed very little bandwidth, which is why I chose 64 points. The same bandwidth with four points (QPSK) carries a third of the data. The price is noise: an error rate of one in a thousand needs 21.2 dB, against 8.5 dB for QPSK.</p>'
                ),
                prose(
                    '<p>A root-raised-cosine filter at each end keeps the signal inside its channel without smearing one symbol into the next. I compared it with a Butterworth filter of the same width, which also met the bandwidth limit. Its eye was closed before any noise was added, and 7.9% of bits were wrong.</p>'
                ),
            ),
            figs(
                fig(
                    'link-filter-spectrum',
                    'Transmitted spectra with no filter, a Butterworth filter and a root-raised-cosine filter',
                    'The spectrum. Both filters keep the signal inside the shaded channel.',
                ),
                fig(
                    'link-filter-rrc',
                    'Eye diagram with the root-raised-cosine filter, open at the sampling instant',
                    'The eye with the root-raised-cosine (RRC) filter. In the middle, every line passes through one of the eight levels.',
                ),
                fig(
                    'link-filter-butterworth',
                    'Eye diagram with the Butterworth filter, already closed',
                    'The eye with the Butterworth filter. It’s already closed.',
                ),
            ),
        )
        + sec(
            'Does it match theory?',
            prose(
                '<p>From 8 to 22 dB the measured error rate follows the textbook curve. At 18 dB it was 1.27 × 10<sup>−2</sup> against 1.28 × 10<sup>−2</sup> in theory, which still damages about one character in ten. At 24 dB only 14 of 414,400 bits were wrong. At 6 dB, 84% of the characters were wrong and nothing could be read. The last plot in the panel above shows my measurements on the curve.</p>'
            ),
        )
        + sec(
            'Putting it in Glasgow',
            prose(
                '<p>An SNR doesn’t mean much on its own, so I worked out where a user would have to stand. With the COST-231 Hata model for a rooftop mast in the city centre, 24 dB is 1.6 km away, 18 dB is 2.4 km and 6 dB is 5.3 km.</p><p>Then I fixed the errors. Adding 32 Reed-Solomon check bytes to each block removed every error at 24 dB, but hardly helped at 18 dB, where about 25 bytes in each block are wrong and it can only repair 16. With 96 check bytes there were no errors at 18 dB in 200 transmissions, though the data rate fell from 60 to 34.5 kbit/s. Try both in the panel above.</p>'
            ),
            figs(
                fig(
                    'link-city-distance',
                    'Bit error rate against distance from the mast, with no code and with two Reed-Solomon codes',
                    'Error rate against distance from the mast. The dotted lines mark 24, 18 and 6 dB.',
                ),
                fig(
                    'link-city-codes',
                    'Bit error rate at 18 dB against the number of check bytes, with data rates',
                    'More check bytes at 18 dB. The two points at the bottom had no errors at all.',
                ),
            ),
        )
        + sec(
            'What I learnt',
            prose(
                '<p>The modulation and the code have to be chosen for the distances a system must cover. No code can save 64-QAM at 6 dB, so a real link drops to a smaller constellation as the signal weakens, which is what Wi-Fi and 5G do.</p>'
            ),
        ),
        [('Notebook on GitHub', CODE + 'comms-signal-processing-python/channel-simulation'), pdf('channel-simulation')],
        tag='Communications',
        tile='Send your own message as 64-QAM, add noise, and see what arrives in Glasgow city centre.',
        tiletry='Send a message',
        wide=True,
    )

    add(
        'logic-minimiser',
        'Boolean minimiser',
        'My Quine-McCluskey program, running in your browser. Give it a truth table and it finds a simplified expression, showing every step.',
        'qm',
        [
            ('Course', 'Introductory Programming 2, Glasgow, 2025'),
            ('Original', 'Python'),
            ('Here', 'Up to six variables, with don’t-care terms'),
            ('Checked', 'Same answer as the Python program on 6,000 random functions'),
        ],
        sec('Try it', lab('qm', '<p>The interactive version needs JavaScript. The Python program is on GitHub.</p>'))
        + sec(
            'Why bother?',
            side(
                prose(
                    '<p>Every term in a Boolean expression costs gates on a chip. A Karnaugh map simplifies an expression by eye, and it works well up to four variables. Beyond that the patterns are hard to see, so it helps to have a method a computer can follow. Quine-McCluskey is that method.</p><p>My program stores each term as two integers, one for the bits and one marking the positions that no longer matter. Two terms combine when their marks match and their bits differ in exactly one place, which is a single exclusive-OR and a bit count.</p>'
                ),
                prose(
                    '<p>Finding the prime implicants is exact. Choosing between them is harder. The program takes the essential ones first, then keeps picking whichever covers the most rows still left. That is quick and nearly always good, but with five or more variables it can leave an extra term. Petrick’s method would guarantee the smallest answer, and it’s the first thing I’d add.</p>'
                ),
            ),
        ),
        [('Python code on GitHub', CODE + 'quine-mccluskey'), pdf('quine-mccluskey')],
        tag='Python',
        tile='Fill in a Karnaugh map, and my Quine-McCluskey program simplifies it step by step.',
        tiletry='Minimise something',
    )

    add(
        'rover-control',
        'Steering a rover',
        'A turning controller for a wheeled rover, modelled in MATLAB and Simulink, then retuned so that it stops on the right heading.',
        'rover',
        [
            ('Course', 'Simulation of Engineering Systems 3, Glasgow, 2026'),
            ('Tools', 'MATLAB, Simulink'),
            ('Model', 'Nine states, fourth-order Runge-Kutta, 1 ms steps'),
            ('Reports', 'Part 1 (six pages) and part 2 (five pages)'),
        ],
        sec(
            'Before and after',
            prose(
                '<p>The rover starts out facing −12° and is told to turn to 55°. With the gain in the brief it swings back and forth for 11 seconds. With my final design it settles on 55° in 2.5 seconds.</p>'
            ),
            figs(
                fig(
                    'rover-compare-heading',
                    'Heading against time for three controller designs',
                    'Heading. Red is the gain from the brief, green is a lower gain, and blue is the final design.',
                ),
                fig(
                    'rover-compare-motor',
                    'Right motor voltage against time for the original and final designs',
                    'Right motor voltage. The original (red) keeps swinging into reverse.',
                ),
            ),
        )
        + sec(
            'A gain that was too high',
            side(
                prose(
                    '<p>The rover has no steering. A controller compares its compass heading with the target and turns the error into a voltage, which is added to the motors on one side and taken from the other. I derived the model as nine first-order equations, wrote the simulation in MATLAB with my own Runge-Kutta routine, and built the same system in Simulink. The two agreed to about 10<sup>−13</sup> degrees.</p><p>The gain given in the brief, 10.5, was a poor design. The rover overshot its 55° target by 62.6°, kept swinging for 11 seconds, asked for 17.7 V from a 3 V drive, and still stopped 2.5° off.</p>'
                ),
                fig('rover-simulink', 'Top level of the Simulink model', 'The Simulink model I used to check the MATLAB code.'),
            ),
        )
        + sec(
            'Adding an integral term',
            prose(
                '<p>Turning the gain down calms the oscillation but leaves a bigger error, because once the motors reach a steady speed they make no force and the rover can come to rest on any heading. No single gain fixes both. An integral term does: the voltage keeps changing until the error is zero.</p>'
            ),
            table(
                'The final design against the original.',
                ['', 'Original, G<sub>C</sub> = 10.5', 'Proportional, G<sub>C</sub> = 2', 'Final, with K<sub>I</sub> = 0.9'],
                [
                    ['Overshoot', '62.6°', '30.2°', '43.5°'],
                    ['Settling time', '11.2 s', '1.4 s', '2.5 s'],
                    ['Final error', '2.5°', '14.5°', 'none'],
                    ['Right motors', '−11.7 to 16.8 V', '0.2 to 4.3 V', '0.2 to 4.7 V'],
                ],
            ),
            figs(
                fig('rover-gains', 'Heading response for five proportional gains', 'Raising the proportional gain.'),
                fig('rover-integral', 'Heading response for five integral gains', 'Adding integral gain.'),
            ),
        )
        + sec(
            'Changing speed mid-turn',
            side(
                prose(
                    '<p>The last part let the forward speed change during the turn. I fitted a fifth-order polynomial through six speed readings with Newton’s divided differences, first by hand and then in MATLAB without any built-in interpolation.</p><p>It passes through every point but dips below them at the start, which is when the turn happens. The slower start cut the peak heading from 98.5° to 94.9°.</p>'
                ),
                fig('rover-speed', 'Interpolated forward speed against time', 'The interpolated speed against the six readings.'),
            ),
        )
        + sec(
            'Limits',
            prose(
                '<p>The model hasn’t been tested on a real rover. It ignores voltage limits and wheel slip, and a 43.5° overshoot is still a lot.</p>'
            ),
        ),
        [pdf('rover-control-part-1'), pdf('rover-control-part-2')],
        tag='Control',
        tile='A turning controller retuned in MATLAB, so the rover settles in 2.5 seconds instead of 11.',
    )

    add(
        'uas-aircraft',
        'An aircraft for the UAS Challenge',
        'Glasgow University Drones is building an aircraft that takes off like a drone and flies like a plane. I’m the electronics lead.',
        'uas',
        [
            ('Competition', 'IMechE UAS Challenge 2027'),
            ('Fly-off', '28 June to 1 July 2027, BMFA Buckminster'),
            ('Team', 'Team 51, Glasgow University Drones'),
            ('My part', 'Electronics lead'),
            ('Status', 'Concept paper submitted, November 2026'),
        ],
        sec(
            'The aircraft',
            prose(
                '<p>The Institution of Mechanical Engineers’ UAS Challenge asks student teams to design, build and fly an uncrewed aircraft on a set of missions. Ours is called Phoenix. Four propellers on two booms lift it straight up, a wing carries it once it’s moving, and a fifth propeller at the back pushes it along. It needs no runway, and it doesn’t have to hold itself up on propellers for the whole flight.</p>'
            ),
            figs(
                fig('uas-perspective', 'CAD model of the aircraft seen from above and to one side', 'The team’s CAD model.'),
                fig(
                    'uas-top',
                    'CAD model seen from above',
                    'From above: four lifting propellers on the booms and one pusher behind the body.',
                ),
            ),
            figs(
                fig('uas-front', 'CAD model seen from the front', 'From the front.'),
                fig('uas-side', 'CAD model seen from the side', 'From the side.'),
            ),
        )
        + sec(
            'My part',
            prose(
                '''<ul><li>I lead the electronics, and most of my time has gone on the propulsion system: what turns the propellers and how it’s powered.</li><li>I compiled the team’s concept paper, which we submitted in November 2026.</li><li>I set up the regular meetings and work with our academic advisers.</li><li>I raised £1,820 for the society from an outside sponsor and a University grant.</li></ul>'''
            ),
        )
        + note('<p>The design is still changing, so there are no performance figures here yet. I’ll add more as we build it.</p>'),
        [],
        tag='In progress',
        tile='A quadplane for the 2027 IMechE UAS Challenge. I lead the electronics.',
    )

    add(
        'cold-chain-logger',
        'Cold-chain transport logger',
        'An STM32 logger that watches temperature and knocks while a package is moving, and sounds an alarm when either goes out of range.',
        'logger',
        [
            ('Team', 'Pair project with Elyas Omar'),
            ('Course', 'Embedded Processors, UESTC, 2026: 82%'),
            ('Board', 'NUCLEO-L432KC (Arm Cortex-M4F)'),
            ('Sensors', 'TMP102 on I2C, ADXL345 on SPI'),
            ('Tools', 'C++, Mbed OS 6, Keil Studio'),
        ],
        sec(
            'How it works',
            side(
                prose(
                    '<p>Medicines and vaccines have to stay within a temperature range in transit, and a dropped box can damage them too. The logger sits idle until a button press starts a journey. It then reads both sensors every two seconds, sleeping in between, and logs every event.</p><p>If the temperature leaves its range or the accelerometer feels a shock, the red LED comes on and a 2 kHz tone beeps. Three good temperature readings in a row return it to normal. A second button press ends the journey and prints the full log.</p><p>The design follows the World Health Organization’s 2 to 8 °C range for vaccines and a 2 g shock limit. The build we submitted has its limits set to 20 to 30 °C and 1.2 g.</p>'
                ),
                fig(
                    'logger-demo',
                    'The logger on a breadboard, connected to a laptop showing its serial output',
                    'The breadboard build during our demonstration, with the event log on the laptop.',
                ),
            ),
            svg('logger-states.svg', 'The three states and what moves the logger between them.'),
            svg('logger-block.svg', 'Two sensors on separate buses, the button on an interrupt and the buzzer on PWM.'),
        )
        + sec(
            'A fault worth remembering',
            prose(
                '<p>Partway through, both sensors stopped responding at once. I tested each one on its own, which pointed to the board instead of our code. On the NUCLEO-L432KC, two solder bridges join a pair of the pins we were using for SPI to the I2C pins. Moving SPI to free pins fixed it.</p>'
            ),
        )
        + sec(
            'Code structure',
            prose(
                '<p>The code is split into modules, each with its own header: the main state machine, a driver for each sensor, and the event log. The button only sets a flag inside its interrupt, and the main loop does the work, because printing and sleeping aren’t safe inside an interrupt handler.</p>'
            ),
        ),
        [('Code on GitHub', CODE + 'stm32-embedded/cold-chain-logger')],
        tag='Embedded',
        tile='An STM32 that sounds an alarm when a package gets too warm or takes a knock.',
    )

    add(
        'amplifiers',
        'Amplifiers, simulated and built',
        'Six analogue labs from Chengdu: three amplifiers in LTspice, then transistor, MOSFET and op-amp stages on a breadboard.',
        'amps',
        [
            ('Course', 'Fundamentals of Analogue Circuits, UESTC, 2026'),
            ('Tools', 'LTspice, breadboard, Rigol oscilloscope'),
            ('Report', '25 pages'),
        ],
        sec(
            'On the bench',
            side(
                prose(
                    '<p>I biased a 2N2222 transistor at 1 mA by trimming a potentiometer in its base divider, then drove it with 10 mV at 1 kHz. The output came back 67.5 times larger and upside down, which is what a common-emitter stage should do. It works from 600 Hz up to 330 kHz.</p><p>The MOSFET version gave less gain, 11.3, but its input resistance was more than five times higher. The two op-amp circuits used the same pair of resistors, so their gains should have been 22 and 23. Both came out at 25, most likely from resistor tolerance and from reading such small signals off the screen.</p>'
                ),
                fig(
                    'scope-bjt',
                    'Oscilloscope showing a small yellow input and a large inverted blue output',
                    'The transistor stage. Yellow is the 10 mV input and blue is the output, upside down.',
                    dark=True,
                ),
            ),
            table(
                'Measured on the breadboard.',
                ['Stage', 'Gain', 'Input resistance', 'Output resistance'],
                [
                    ['Common emitter, 2N2222', '−67.5', '4 kΩ', '2.75 kΩ'],
                    ['Common source, NMOS', '−11.3', '22.6 kΩ', '1.65 kΩ'],
                    ['Inverting op-amp', '−25 (theory −22)', '', ''],
                    ['Non-inverting op-amp', '25 (theory 23)', '', ''],
                ],
            ),
            figs(
                fig('scope-opamp-inv', 'Oscilloscope showing the inverting op-amp', 'The inverting op-amp.', dark=True),
                fig('scope-opamp', 'Oscilloscope showing the non-inverting op-amp', 'The non-inverting op-amp.', dark=True),
            ),
        )
        + sec(
            'What feedback buys you',
            prose(
                '<p>In LTspice I measured one amplifier with and without negative feedback. Without it, doubling the input from 100 to 200 mV cut the gain almost in half, because the output was clipping. With feedback the gain was lower to start with, but it stayed put.</p>'
            ),
            table(
                'Gain of the same amplifier in LTspice.',
                ['Input', 'Without feedback', 'With feedback'],
                [['100 mV', '100', '44'], ['200 mV', '55', '45']],
            ),
            prose(
                '<p>The other two simulations were a differential pair with a gain of 120 and a two-stage amplifier with a gain of 16.5. The pair rejected common signals perfectly, which only happens in a simulation where both transistors are identical.</p>'
            ),
        ),
        [pdf('analogue-circuits')],
        tag='Analogue',
        tile='Transistor, MOSFET and op-amp stages, first in LTspice and then on a breadboard.',
    )

    add(
        'line-following-robot',
        'Line-following robot',
        'This year’s team design project: a robot that has to follow a line and make its own decisions. I lead a team of six.',
        'pwm',
        [
            ('Course', 'Team Design Project 3, Glasgow, 2026 to 2027'),
            ('Team', 'Six students'),
            ('My part', 'Project lead, firmware, and testing the team’s boards'),
            ('Controller', 'NXP KL25Z (Arm Cortex-M0+)'),
            ('Status', 'Driving a set loop, November 2026'),
        ],
        sec(
            'So far',
            prose(
                '<p>The rover now drives a set loop on its own. I wrote its firmware in register-level C, and I test and debug all of the team’s circuit boards. That meant finding islands of unconnected ground on the motor driver boards, which we bridged with jumper wires until the replacements arrived, and a breakout board whose motor signals were on the wrong side of the header.</p><p>The project carries on next semester, and I’ll write it up properly then, with photos.</p>'
            ),
        ),
        [('Firmware on GitHub', CODE + 'tdp3-line-following-robot')],
        tag='In progress',
        tile='I lead a six-person team and write the firmware. It now drives a set loop.',
    )

    # ------------------------------------------------------------------ smaller pieces
    add(
        'heart-rate-monitor',
        'Heart rate monitor',
        'A battery-powered monitor that reads the pulse from a finger clip and shows it in beats per minute. A Year 2 project by a team of four.',
        'pulse',
        [
            ('Team', 'Four students, Team 21 (KEFF Tech)'),
            ('Course', 'Electronic Design Project 2, Glasgow, 2025 to 2026'),
            ('My part', 'Circuit, PCB layout, build and code with the team, and unofficial lead until February 2026'),
            ('Controller', 'NXP LPC1768 on an mbed board'),
            ('Tools', 'OrCAD Capture, Allegro, Mbed, oscilloscope'),
        ],
        sec(
            'How it works',
            prose(
                '<p>A clip shines infrared light into the fingertip, and a phototransistor on the other side picks up the small changes as blood pulses through. The raw signal is tiny and sits on a large steady offset, so a two-stage band-pass amplifier built around MCP6292 op-amps strips the offset and amplifies the pulse.</p><p>An LPC1768 microcontroller smooths the pulse and counts a beat each time it rises through a threshold, ignoring anything too soon after the last one. The reading appears on an LCD, an 8×8 LED matrix shows a beating heart or the pulse trace, and an RGB LED flashes with each beat.</p>'
            ),
            svg('hrm-block.svg', 'How the monitor’s parts fit together.'),
        )
        + sec(
            'Results',
            prose(
                '<p>On the finished board a resting reading of 58 beats per minute rose to 88 after a walk outside, and a smartwatch gave similar readings.</p>'
            ),
        )
        + sec(
            'My part',
            prose(
                '<p>We didn’t split the work into fixed roles. All four of us worked on the circuit, the layout in Allegro, building, testing and code. Until I left for Chengdu in February 2026 I acted as the team’s unofficial lead, and I set up our risk register.</p><p>The rest of the team did the life cycle assessment, the final report, the presentation, the photos and the videos after I left, so none of them are shown here.</p>'
            ),
        ),
        [],
        tag='Year 2 team',
        tile='Infrared light, a band-pass amplifier and beat detection, by a Year 2 team of four.',
    )

    add(
        'stm32-labs',
        'STM32 and real-time labs',
        'Thirteen small programs for a Cortex-M4, and what happens inside one when an interrupt arrives.',
        'pwm',
        [
            ('Courses', 'Embedded Processors, UESTC, 2026 (82%) and Real Time Computer Systems 3, Glasgow, 2026'),
            ('Boards', 'NUCLEO-L432KC and STM32F4 Discovery'),
            ('Tools', 'C++, C, Arm assembly, Mbed OS 6, Keil'),
            ('Best result', 'Sensor current cut about 40 times'),
        ],
        sec(
            'Sensors and timers',
            side(
                prose(
                    '<p>These programs build up from blinking an LED to reading sensors over SPI and I2C. In the third lab eight LEDs show which way, and how far, the board is tilted on each axis. In the fourth, keeping a temperature sensor shut down and waking it only for a one-shot reading cut its current by about 40 times.</p><p>Keil Studio Cloud closed when Arm ended Mbed, and it took the original projects with it. Lab 1’s files survived. I recovered the rest from the code printed in my lab reports.</p>'
                ),
                fig(
                    'breadboard-tilt',
                    'Breadboard with a NUCLEO board, an accelerometer and coloured LEDs',
                    'The tilt display: an accelerometer, a NUCLEO board and an LED for each direction.',
                    narrow=True,
                ),
            ),
            figs(
                fig('scope-pwm-30', 'Oscilloscope showing a waveform that is mostly low', 'The PWM output at a 30% duty cycle.', dark=True),
                fig(
                    'scope-pwm-70',
                    'Oscilloscope showing a waveform that is mostly high',
                    'The same output two seconds later, at 70%.',
                    dark=True,
                ),
            ),
            table(
                'The programs.',
                ['Lab', 'What it does'],
                [
                    ['1', 'Two buttons move the board between idle, blinking and on, acting on each press as it happens'],
                    ['1', 'A square wave from 100 Hz to 2 kHz, set by a potentiometer and timed in software'],
                    ['1', 'A three-mode signal controller that ends with a pattern of 10, 20, 40 and 80 ms steps'],
                    ['2', 'A 1 kHz PWM output that a timer interrupt switches between 70% and 30% every two seconds'],
                    ['3', 'Sets up SPI for the ADXL345 accelerometer, reads its three axes, then drives LEDs from them'],
                    ['3', 'Eight LEDs show the direction and amount of tilt'],
                    ['4', 'Reads and averages the TMP102 temperature sensor over I2C'],
                    ['4', 'Puts the sensor into shutdown and compares its current in both modes'],
                    ['4', 'Takes a one-shot reading each time a button interrupt fires'],
                ],
            ),
        )
        + sec(
            'Looking back',
            prose(
                '<p>Recovering the code meant reading it again, and two things stood out. In the last task the program waits 20 ms for a conversion that typically takes 26 ms, so a reading can return the previous result. And temperatures between 0 and −1 °C would print without their minus sign, because the whole-number part is rounded towards zero before it’s printed.</p>'
            ),
        )
        + sec(
            'What an interrupt costs',
            side(
                prose(
                    '<p>In Real Time Computer Systems 3, Elyas Omar and I put an oscilloscope on an STM32F4 Discovery board to see how it handles a button press. The course supplied the code, and the measurements are ours.</p><p>The handler itself ran for 2.88 µs, but the main program lost 9.04 µs. The rest went on saving the processor’s registers to the stack and restoring them afterwards. We had already watched those registers appear on the stack in the debugger.</p>'
                ),
                table(
                    'Measured at a 16 MHz clock.',
                    ['', 'Time'],
                    [
                        ['Button press to handler', '3.68 µs (59 clock cycles)'],
                        ['Time in the handler', '2.88 µs'],
                        ['Main loop, undisturbed', '23 µs'],
                        ['Main loop, interrupted', '32.04 µs'],
                        ['Time lost to the interrupt', '9.04 µs'],
                    ],
                ),
            ),
        ),
        [('Code on GitHub', CODE + 'stm32-embedded')],
        tag='Embedded',
        tile='Timers, PWM, SPI and I2C on a Cortex-M4, and the real cost of an interrupt.',
    )

    add(
        'signal-processing',
        'Signals and spectra',
        'Three communications labs: building signals in Python, finding them on a spectrum, and watching noise close an eye diagram.',
        'spectrum',
        [
            ('Course', 'Communication Systems 3, Glasgow, 2026'),
            ('Tools', 'Python, NumPy, Keysight oscilloscope, PicoScope'),
            ('Reports', 'Five, three and three pages'),
        ],
        sec(
            'Building signals',
            prose(
                '<p>The first lab sampled a 5 Hz sine at several rates, including one below twice its frequency, where an 8 Hz sample rate makes it look like 3 Hz. I then built AM signals, wrote the discrete Fourier transform from its definition, checked it against NumPy’s, and filtered a signal in the frequency domain.</p>'
            ),
            figs(
                fig(
                    'dsp-task1',
                    'Sine waves sampled at several rates, with aliasing at the lowest rate',
                    'Sampling a sine at different rates.',
                ),
                fig('dsp-task2', 'AM signals with normal and over-modulation', 'AM with normal modulation and over-modulation.'),
            ),
            fig(
                'dsp-task4',
                'Six spectra showing the effect of array length, sample rate and carrier frequency',
                'Spectra under different sampling choices, including leakage.',
            ),
        )
        + sec(
            'Finding them on a spectrum',
            prose(
                '<p>The second lab measured real signals with the scope’s FFT and compared every peak with a Python model of the same signal. Once the model used the scope’s own frequency spacing, the levels agreed to within 0.2 dB.</p><p>One capture fooled me. The channel was still set for a 10:1 probe, so the trace ran off the screen and the scope took the spectrum of a clipped sine. It showed a convincing set of harmonics that weren’t in the signal.</p>'
            ),
            figs(
                fig(
                    'spectra-sine-clipped',
                    'Spectra of a 1 kHz sine wave, correct and clipped',
                    'The same sine with the right and wrong probe settings.',
                ),
                fig(
                    'spectra-square',
                    'Spectrum of a 25% square wave with the fourth and eighth harmonics missing',
                    'A 25% square wave. Its fourth and eighth harmonics vanish, as theory predicts.',
                ),
            ),
            figs(
                fig(
                    'spectra-fm-carrier',
                    'Spectrum of an FM signal whose carrier has disappeared',
                    'An FM signal set so that its carrier disappears completely.',
                ),
                fig(
                    'spectra-fm-wide',
                    'Three FM spectra that widen as the frequency deviation grows',
                    'FM spreads wider as the frequency deviation grows.',
                ),
            ),
        )
        + sec(
            'Watching the eye close',
            prose(
                '<p>An eye diagram draws every symbol on top of the last, so the clear space in the middle shows how much noise the receiver can take. I measured one for a two-level signal and one for a four-level signal, which carries twice the data. At 24 dB both were open. At 18 dB the two-level eye was still 79 mV tall while the four-level eye was down to 15 mV, and at 12 dB neither was clear.</p>'
            ),
            figs(
                fig('eyes-24', 'Two eye diagrams at 24 dB, both open', '24 dB, with two levels above and four below.'),
                fig('eyes-18', 'Two eye diagrams at 18 dB, partly closed', '18 dB.'),
                fig('eyes-12', 'Two eye diagrams at 12 dB, both closed', '12 dB.'),
            ),
        ),
        [
            ('Notebook on GitHub', CODE + 'comms-signal-processing-python'),
            pdf('simulating-communication-systems'),
            pdf('spectrum-analysis'),
            pdf('eye-diagrams'),
        ],
        tag='Communications',
        tile='AM, FM and eye diagrams, built in Python and measured on a scope.',
    )

    add(
        'ring-counter',
        'Ring counter on an FPGA',
        'Digital logic in Quartus on a MAX 10 board: an adder driving a seven-segment display, a ripple counter and an 8-bit ring counter.',
        'ring',
        [
            ('Course', 'Digital Electronics 2, Glasgow, 2025'),
            ('Board', 'Terasic DE10-Lite (Intel MAX 10)'),
            ('Tools', 'VHDL, Quartus, oscilloscope, signal generator'),
            ('Report', 'Eight pages'),
        ],
        sec(
            'The ring counter',
            side(
                prose(
                    '<p>I turned a provided 8-bit shift register into a ring counter by feeding its last output back to its serial input and loading 00000001. The single 1 then runs round the eight LEDs for ever, repeating every eight clock cycles. It’s the same pattern as the red LEDs on the home page.</p><p>I checked reset and shifting in a waveform simulation first, then assigned the pins and programmed the board. It ran from a push-button and from an external signal generator, with the clock checked on an oscilloscope.</p>'
                ),
                fig('ring-fpga', 'Lab bench with a signal generator and oscilloscope connected to the FPGA board', 'The bench set-up.'),
            ),
            fig(
                'ring-simulation-waveform',
                'Quartus simulation of a single 1 shifting through eight outputs',
                'The simulation, before programming the board.',
            ),
        ),
        [('Files on GitHub', CODE + 'de2-vhdl-ring-counter'), pdf('ring-counter')],
        tag='VHDL',
        tile='One lit LED chasing round eight, simulated in Quartus and run on a MAX 10.',
    )

    add(
        'year1-pcbs',
        'First circuit boards',
        'An electronic dice and a logic board, designed, built and tested by hand in Year 1, and an op-amp filter board from Year 2.',
        'dice',
        [
            ('Courses', 'Engineering Skills 1 (2024) and Electronic Design Project 2 (2025), Glasgow'),
            ('Tools', 'OrCAD Capture, Allegro, bench supply, multimeter, soldering iron'),
        ],
        sec(
            'Electronic dice',
            prose(
                '<p>I designed the circuit, drew it in OrCAD Capture, laid out a double-sided board in Allegro, then built and tested it myself. A 74HC132 and a 74HC175 light seven LEDs in the pattern of a dice. Testing for shorts and open circuits found some diodes the wrong way round, which I corrected.</p>'
            ),
            figs(
                fig(
                    'dice-copper-top',
                    'Top copper of the dice board: chip and LED pads joined by tracks, with copper filling the rest',
                    'Top copper.',
                    dark=True,
                ),
                fig(
                    'dice-copper-bottom',
                    'Bottom copper of the dice board, with Kartike_S written in it',
                    'Bottom copper, seen through the board, with my name in the corner.',
                    dark=True,
                ),
            ),
            fig(
                'dice-schematic',
                'Schematic of the electronic dice',
                'The schematic. The button lets pulses from an oscillator into three flip-flops, which step through six states, one for each face.',
            ),
        )
        + sec(
            'Logic board',
            prose(
                '<p>A 22-part board with Schmitt inverters, a shift register, exclusive-OR gates, seven LEDs and a regulator. After testing the first board I moved more of the connections to the bottom layer to make it simpler.</p>'
            ),
            figs(
                fig('logic-copper-top', 'Top copper of the logic board, with few tracks', 'Top copper.', dark=True),
                fig(
                    'logic-copper-bottom',
                    'Bottom copper of the logic board, with most of the tracks',
                    'Bottom copper, which carries most of the tracks.',
                    dark=True,
                ),
            ),
            fig('logic-board-schematic', 'Schematic of the logic board', 'The schematic.'),
        )
        + sec(
            'Op-amp filter',
            prose(
                '<p>The first design lab of Electronic Design Project 2: a band-pass stage around an MCP6291 that passes roughly 0.5 to 8 Hz with a gain of about six, the range a pulse signal sits in. I drew the schematic, laid out the board and exported the artwork for the photomask.</p>'
            ),
            figs(
                fig('dp2-copper', 'Copper of the amplifier board', 'The board’s pads and tracks.', dark=True),
                fig('dp2-schematic', 'Schematic of the band-pass amplifier', 'The schematic.'),
            ),
        ),
        [('Design files on GitHub', CODE + 'year1-pcb-design')],
        tag='OrCAD',
        tile='An electronic dice and a logic board, designed, soldered and tested in Year 1.',
    )
    return P


# ---------------------------------------------------------------------- home page
YEARS = [
    (
        '2027',
        'What’s coming',
        [
            (
                'Summer internship, Applications team',
                'Raspberry Pi, Cambridge',
                'Summer 2027',
                ['Alongside a two-year UKESF Scholarship with Raspberry Pi.'],
            ),
            (
                'UAS Challenge fly-off',
                'Glasgow University Drones',
                '28 June to 1 July 2027',
                ['Flying the society’s <a href="projects/uas-aircraft.html">VTOL aircraft</a> against other universities.'],
            ),
        ],
    ),
    (
        '2026',
        'A nuclear site, a semester in China and a society to run',
        [
            (
                'Engineering and Maintenance Summer Placement',
                'Sellafield Ltd, Cumbria',
                'July to September 2026',
                [
                    'Wrote control logic in Taylor Control Language so that a waste plant’s normal running depends on a new air-flow meter, and built an offline test environment to prove it before installation.',
                    'Traced a fault that was halting an evaporator to a signal converter, and switched the live control system to its backup under supervision.',
                    'Set up inspection routes for a Boston Dynamics Spot, tested its AI anomaly detection and debugged ROS 2 reference frames.',
                    'Proposed a client-task workflow for the robotics team, which was approved, and presented my placement to the Director of Maintenance.',
                ],
            ),
            (
                'Vice President',
                'Glasgow University Drones',
                '2026 to now',
                [
                    'Many members left last year. I’ve recruited, set tasks and appointed project leads, and the society now has more than 30.',
                    'Electronics lead for our entry to the 2027 UAS Challenge.',
                ],
            ),
            (
                'Student Representative',
                'Third-year Electronics and Electrical Engineering, Glasgow',
                '2026 to now',
                [
                    'Raised two problems with Communication Systems 3. Slides now go up before each lecture, and the two-hour lecture has a break.'
                ],
            ),
            (
                'International Ambassador',
                'James Watt School of Engineering',
                'February 2026 to now',
                [
                    'Presented to about 40 prospective exchange students in Chengdu, and now support two who came to Glasgow this year.',
                    'Helping the University build a support programme for later exchange students.',
                ],
            ),
            (
                'Co-founder and CEO',
                'Kathode',
                '2026 to now',
                [
                    'An early-stage idea for low-cost electric car charging built into on-street parking, for streets of tenements with nowhere to charge.'
                ],
            ),
        ],
    ),
    (
        '2025',
        'First boards for other people',
        [
            (
                'Head of Electronics',
                'Glasgow University Drones',
                'September 2025 to now',
                [
                    'Lead three to five electronics engineers, approve every schematic and layout, and run KiCad workshops.',
                    'Proposed and designed the <a href="projects/drone-kit.html">educational drone kit</a>.',
                ],
            ),
            (
                'Electronic Engineer, voluntary',
                'Atreides Industries, drone start-up',
                'June to November 2025',
                [
                    'Owned the layout of a six-layer <a href="projects/flight-controller.html">flight controller</a>.',
                    'Repaired damaged speed controllers and dealt with suppliers.',
                ],
            ),
            (
                'Joined the society',
                'Glasgow University Drones',
                'February 2025',
                ['It was young enough that a first-year could take on real work.'],
            ),
        ],
    ),
    (
        '2024',
        'Starting out',
        [
            (
                'BEng Electronics and Electrical Engineering',
                'University of Glasgow',
                'September 2024',
                ['Finished first year on the Engineering Excellence List.'],
            ),
            (
                'Maths and Physics Tutor',
                'Self-employed since 2024',
                'Tutoring since 2022',
                ['Taught about ten students last year. They all got an A or B, and 80% got into their first-choice university.'],
            ),
        ],
    ),
]

GRADES = [
    (
        'Year 1, 2024 to 2025',
        [
            ('Electronic Engineering 1X', 20, 'A2'),
            ('Electronic Engineering 1Y', 20, 'A5'),
            ('Engineering Skills 1', 10, 'A4'),
            ('Materials 1', 10, 'A2'),
            ('Dynamics 1', 10, 'C3'),
            ('Engineering Mathematics 1', 40, 'A2'),
            ('Thermodynamics 1', 10, 'A2'),
        ],
    ),
    (
        'Year 2, first semester, 2025',
        [
            ('Digital Electronics 2', 10, 'A2'),
            ('Electrical Circuits 2', 10, 'B1'),
            ('Power Electronics 2', 10, 'A5'),
            ('Introductory Programming 2', 10, 'A1'),
            ('Engineering Mathematics 2', 20, 'A2'),
        ],
    ),
]
YEAR3 = [
    'Communication Systems 3',
    'Control 3',
    'Electromagnetic Compatibility 3',
    'Electronic Circuit Design 3',
    'Electronic Devices 3',
    'Electronic System Design 3',
    'Engineering Career Skills 3',
    'Power Engineering 3',
    'Real Time Computer Systems 3',
    'Simulation of Engineering Systems 3',
    'Team Design Project EE3',
    'Advanced Programming and Software Engineering 3',
]

SKILLS = [
    ('KiCad', 'A six-layer board with blind vias and a two-layer drone kit, with their checks, Gerbers and assembly files'),
    ('OrCAD Capture and Allegro', 'Year 1 boards, designed, built and tested, and the Year 2 design labs'),
    ('Verilog and Vivado', 'The RISC16 processor: its ALU, part of its control unit and its tests'),
    ('VHDL and Quartus', 'Logic on a MAX 10 FPGA'),
    ('C and C++ on Arm Cortex-M', 'STM32 with Mbed OS, and an NXP KL25Z at register level'),
    ('SPI, I2C, UART, PWM and interrupts', 'Sensor drivers, motor control and debug output'),
    ('Python', 'A radio link, signal processing with NumPy and a logic minimiser'),
    ('MATLAB and Simulink', 'A nine-state rover model and its controller'),
    ('Sentaurus TCAD', 'A p-n junction, a MOS capacitor and a MOSFET'),
    ('LTspice and PSpice', 'Differential, multistage and feedback amplifiers, and filters'),
    ('ABB MOD 300, Advant and 800xA', 'Control logic and card replacement at Sellafield'),
    ('ROS 2 and Boston Dynamics Spot', 'Inspection routes and reference frames at Sellafield'),
    ('Bench equipment', 'Oscilloscopes, spectrum measurements, signal generators, soldering and rework'),
]
