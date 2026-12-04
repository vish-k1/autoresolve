# Rebuilding the report

Requires Node.js with the `docx` package, and Python with `matplotlib` and `pygments`.

```bash
python diagrams.py ../diagrams                       # architecture, DFD, ER, use case, status flow
python codeimg.py ../.. ../diagrams                  # source-code images
VARIANT=all node build.js ../.. ../diagrams ../AutoResolve_Final_Project_Report.docx
```

`VARIANT=all` puts all five certificates (one per member + department copy) in one file.
Yellow-highlighted text in the report marks data still to be filled in.
